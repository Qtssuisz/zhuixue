import { FacilityStatus, Lift, Resort, Trail, TrailDifficulty } from '../../models/types';
import { conditionsClient, resortRepository } from '../../services/resortRepository';
import { ConditionsRejectedError } from '../../utils/conditions';
import { FacilityKind, MAX_FACILITIES, MAX_FACILITY_NAME_LENGTH, moveItem, newFacilityId, validateNames } from '../../utils/facilities';
import { formatUpdatedAt, parseCmInput } from '../../utils/form';
import { CONDITIONS_SOURCE_LABEL, DIFFICULTY_LABEL } from '../../utils/labels';

/** 与云函数校验上限一致 */
const MAX_SNOW_DEPTH_CM = 1000;
const MAX_SNOWFALL_24H_CM = 300;
/** 新增设施默认关闭，避免未确认的设施被误发布为开放 */
const NEW_FACILITY_STATUS: FacilityStatus = 'closed';
const NEW_TRAIL_DIFFICULTY: TrailDifficulty = 'intermediate';

type Mode = 'loading' | 'denied' | 'pick' | 'edit' | 'error';

interface PickItem {
  id: string;
  name: string;
  sourceText: string;
}

interface TrailRow extends Trail {
  difficultyIndex: number;
}

type IndexEvent<Extra = WechatMiniprogram.IAnyObject> = WechatMiniprogram.BaseEvent<
  WechatMiniprogram.IAnyObject,
  { kind: FacilityKind; index: number } & Extra
>;

const STATUS_OPTIONS: { value: FacilityStatus; label: string }[] = [
  { value: 'open', label: '开放' },
  { value: 'hold', label: '暂停' },
  { value: 'closed', label: '关闭' },
];

const DIFFICULTY_OPTIONS: { value: TrailDifficulty; label: string }[] = (
  ['beginner', 'intermediate', 'advanced', 'expert', 'park'] as TrailDifficulty[]
).map((value) => ({ value, label: DIFFICULTY_LABEL[value] }));

const KIND_LABEL: Record<FacilityKind, string> = { lifts: '缆车', trails: '雪道' };

function difficultyIndex(difficulty: TrailDifficulty): number {
  return DIFFICULTY_OPTIONS.findIndex((option) => option.value === difficulty);
}

function toTrailRow(trail: Trail): TrailRow {
  return { ...trail, difficultyIndex: difficultyIndex(trail.difficulty) };
}

function sourceText(resort: Resort): string {
  return resort.conditionsUpdatedAt
    ? `${formatUpdatedAt(resort.conditionsUpdatedAt, new Date())} 更新`
    : CONDITIONS_SOURCE_LABEL.demo;
}

Page({
  data: {
    mode: 'loading' as Mode,
    message: '',
    openid: '',
    resorts: [] as PickItem[],
    statusOptions: STATUS_OPTIONS,
    difficultyOptions: DIFFICULTY_OPTIONS,
    maxNameLength: MAX_FACILITY_NAME_LENGTH,
    resortId: '',
    resortName: '',
    baseUpdatedAt: null as string | null,
    sourceText: '',
    snowDepthText: '',
    snowfallText: '',
    lifts: [] as Lift[],
    trails: [] as TrailRow[],
    saving: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    this.init(query.id ? decodeURIComponent(query.id) : '');
  },

  async init(resortId: string) {
    if (!conditionsClient) {
      this.setData({ mode: 'error', message: '未配置云开发环境，无法管理雪况' });
      return;
    }
    try {
      const identity = await conditionsClient.whoami(true);
      this.setData({ openid: identity.openid });
      if (!identity.isAdmin) {
        this.setData({ mode: 'denied' });
        return;
      }
      if (resortId) {
        await this.loadForm(resortId);
      } else {
        const resorts = await resortRepository.listResorts();
        this.setData({ mode: 'pick', resorts: resorts.map((r) => ({ id: r.id, name: r.name, sourceText: sourceText(r) })) });
      }
    } catch (error) {
      this.setData({ mode: 'error', message: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    }
  },

  async loadForm(resortId: string) {
    const resort = await resortRepository.getResort(resortId);
    wx.setNavigationBarTitle({ title: `编辑 · ${resort.name}` });
    this.setData({
      mode: 'edit',
      resortId: resort.id,
      resortName: resort.name,
      baseUpdatedAt: resort.conditionsUpdatedAt,
      sourceText: sourceText(resort),
      snowDepthText: String(resort.snowDepthCm),
      snowfallText: String(resort.snowfall24hCm),
      lifts: resort.lifts,
      trails: resort.trails.map(toTrailRow),
    });
  },

  onCopyOpenid() {
    wx.setClipboardData({
      data: this.data.openid,
      fail: (error) => {
        wx.showModal({ title: '复制失败', content: `${error.errMsg}\n请长按 openid 手动复制`, showCancel: false });
      },
    });
  },

  onPickTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.redirectTo({ url: `/pages/admin/admin?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onSnowDepthInput(event: WechatMiniprogram.Input) {
    this.setData({ snowDepthText: event.detail.value });
  },

  onSnowfallInput(event: WechatMiniprogram.Input) {
    this.setData({ snowfallText: event.detail.value });
  },

  onStatusTap(event: IndexEvent<{ status: FacilityStatus }>) {
    const { kind, index, status } = event.currentTarget.dataset;
    this.setData({ [`${kind}[${index}].status`]: status });
  },

  onSetAllTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { kind: FacilityKind; status: FacilityStatus }>) {
    const { kind, status } = event.currentTarget.dataset;
    const updates: Record<string, FacilityStatus> = {};
    this.data[kind].forEach((_item: Lift | TrailRow, index: number) => { updates[`${kind}[${index}].status`] = status; });
    this.setData(updates);
  },

  onNameInput(event: WechatMiniprogram.Input) {
    const { kind, index } = event.currentTarget.dataset as { kind: FacilityKind; index: number };
    this.setData({ [`${kind}[${index}].name`]: event.detail.value });
  },

  onDifficultyChange(event: WechatMiniprogram.PickerChange) {
    const { index } = event.currentTarget.dataset as { index: number };
    const option = DIFFICULTY_OPTIONS[Number(event.detail.value)];
    if (!option) return;
    this.setData({ [`trails[${index}].difficulty`]: option.value, [`trails[${index}].difficultyIndex`]: Number(event.detail.value) });
  },

  onMoveTap(event: IndexEvent<{ delta: number }>) {
    const { kind, index, delta } = event.currentTarget.dataset;
    const step = Number(delta) < 0 ? -1 : 1;
    if (kind === 'lifts') this.setData({ lifts: moveItem(this.data.lifts, Number(index), step) });
    else this.setData({ trails: moveItem(this.data.trails, Number(index), step) });
  },

  onDeleteTap(event: IndexEvent) {
    const { kind, index } = event.currentTarget.dataset;
    const item = this.data[kind][Number(index)];
    if (!item) return;
    wx.showModal({
      title: `删除${KIND_LABEL[kind]}`,
      content: `确定删除「${item.name || '未命名'}」？保存后才会生效。`,
      confirmColor: '#f87171',
      success: (result) => {
        if (!result.confirm) return;
        if (kind === 'lifts') this.setData({ lifts: this.data.lifts.filter((_lift, i) => i !== Number(index)) });
        else this.setData({ trails: this.data.trails.filter((_trail, i) => i !== Number(index)) });
      },
    });
  },

  onAddTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { kind: FacilityKind }>) {
    const { kind } = event.currentTarget.dataset;
    if (this.data[kind].length >= MAX_FACILITIES) {
      wx.showToast({ title: `${KIND_LABEL[kind]}最多 ${MAX_FACILITIES} 条`, icon: 'none' });
      return;
    }
    const existing = new Set([...this.data.lifts, ...this.data.trails].map((item) => item.id));
    const id = newFacilityId(this.data.resortId, kind, existing, Date.now(), Math.random);
    if (kind === 'lifts') {
      this.setData({ lifts: [...this.data.lifts, { id, name: '', status: NEW_FACILITY_STATUS }] });
    } else {
      this.setData({ trails: [...this.data.trails, toTrailRow({ id, name: '', difficulty: NEW_TRAIL_DIFFICULTY, status: NEW_FACILITY_STATUS })] });
    }
  },

  /** 保存前的本地校验，返回第一条错误；服务端仍会再校验一次。 */
  validateForm(): { ok: true; depth: number; snowfall: number } | { ok: false; error: string } {
    const depth = parseCmInput(this.data.snowDepthText, '雪深', MAX_SNOW_DEPTH_CM);
    if (!depth.ok) return depth;
    const snowfall = parseCmInput(this.data.snowfallText, '24h 新雪', MAX_SNOWFALL_24H_CM);
    if (!snowfall.ok) return snowfall;
    const nameError = validateNames('缆车', this.data.lifts.map((lift) => lift.name))
      ?? validateNames('雪道', this.data.trails.map((trail) => trail.name));
    if (nameError) return { ok: false, error: nameError };
    return { ok: true, depth: depth.value, snowfall: snowfall.value };
  },

  async onSaveTap() {
    if (!conditionsClient || this.data.saving) return;
    const form = this.validateForm();
    if (!form.ok) {
      wx.showModal({ title: '请检查', content: form.error, showCancel: false });
      return;
    }

    this.setData({ saving: true });
    try {
      await conditionsClient.update({
        resortId: this.data.resortId,
        snowDepthCm: form.depth,
        snowfall24hCm: form.snowfall,
        lifts: this.data.lifts.map(({ id, name, status }) => ({ id, name: name.trim(), status })),
        trails: this.data.trails.map(({ id, name, difficulty, status }) => ({ id, name: name.trim(), difficulty, status })),
        baseUpdatedAt: this.data.baseUpdatedAt,
      });
      this.getOpenerEventChannel().emit('saved');
      wx.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 600);
    } catch (error) {
      this.handleSaveError(error);
    } finally {
      this.setData({ saving: false });
    }
  },

  handleSaveError(error: unknown) {
    if (error instanceof ConditionsRejectedError && error.code === 'conflict') {
      wx.showModal({
        title: '雪况已被更新',
        content: '其他人刚刚修改过这个雪场，将重新加载最新数据，请在此基础上再改。',
        showCancel: false,
        success: () => { this.loadForm(this.data.resortId); },
      });
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    wx.showModal({ title: '保存失败', content: message, showCancel: false });
  },
});
