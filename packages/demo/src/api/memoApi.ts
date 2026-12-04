import type { BlockEntity } from '../domain/block';
import { normalizeBlock, parseBackupPayload } from '../domain/migration';
import { getBlockRepository } from '../repositories';
import type { MemoConfigStateProps } from '../store/config/memoConfigState';
import type { MemoListStateProps } from '../store/memo/memoListState';

/**
 * Backward-compatible facade over `BlockRepository`.
 */
class MemoApi {
  async getMemoConfig(): Promise<MemoConfigStateProps> {
    const repo = await getBlockRepository();
    return repo.getConfig();
  }

  async setMemoConfig(config: MemoConfigStateProps): Promise<void> {
    const repo = await getBlockRepository();
    await repo.setConfig(config);
  }

  async getMemoList(): Promise<Array<MemoListStateProps>> {
    const repo = await getBlockRepository();
    return repo.getAllBlocks();
  }

  async setMemoList(memoList: unknown): Promise<void> {
    const repo = await getBlockRepository();
    const parsed = parseBackupPayload(memoList);
    await repo.replaceAllBlocks(parsed.blocks);
  }

  async updateMemoItem(index: number, value: unknown): Promise<void> {
    const repo = await getBlockRepository();
    const list = await repo.getAllBlocks();
    const existing = list[index];
    const normalized = normalizeBlock(value, index, existing?.createdAt);
    if (!normalized) return;
    await repo.upsertBlock({
      ...normalized,
      updatedAt: Date.now(),
    });
  }

  async updateMemoContext(index: number, value: unknown): Promise<void> {
    const repo = await getBlockRepository();
    const list = await repo.getAllBlocks();
    const target = list[index];
    if (!target) return;

    const updated = {
      ...target,
      props: value,
      updatedAt: Date.now(),
    } as BlockEntity;
    await repo.upsertBlock(updated);
  }

  async getMemoItem(index: number): Promise<MemoListStateProps | undefined> {
    const repo = await getBlockRepository();
    const list = await repo.getAllBlocks();
    return list[index];
  }

  async getMemoContext(index: number) {
    const item = await this.getMemoItem(index);
    return item?.props;
  }
}

export default MemoApi;
