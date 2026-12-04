import { useRecoilState, useSetRecoilState } from 'recoil';

import { getBlockRepository } from '../repositories';
import MemoConfigState, {
  type MemoConfigStateProps,
} from '../store/config/memoConfigState';
import SyncState from '../store/sync/syncState';

const useConfig = () => {
  const [memoConfig, setMemoConfig] = useRecoilState(MemoConfigState);
  const setSyncState = useSetRecoilState(SyncState);

  const initMemoConfig = async () => {
    const repo = await getBlockRepository();
    const data = await repo.getConfig();
    const lastSyncedAt = await repo.getMeta<number>('lastSyncedAt');

    setMemoConfig(data);
    setSyncState(prev => ({
      ...prev,
      storageEngine: repo.engine,
      lastSyncedAt: lastSyncedAt ?? prev.lastSyncedAt,
    }));
  };

  const handleSort = (flag?: MemoConfigStateProps['sort']) => {
    const nextSort: MemoConfigStateProps['sort'] =
      flag ?? (memoConfig.sort === 'latest' ? 'oldest' : 'latest');
    const nextConfig: MemoConfigStateProps = {
      ...memoConfig,
      sort: nextSort,
    };

    setMemoConfig(nextConfig);
    getBlockRepository()
      .then(repo => repo.setConfig(nextConfig))
      .catch(console.error);
  };

  return {
    memoConfig,
    initMemoConfig,
    handleSort,
  };
};

export default useConfig;
