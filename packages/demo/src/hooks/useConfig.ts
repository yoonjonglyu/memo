import { useRecoilState, useSetRecoilState } from 'recoil';

import { getBlockRepository } from '../repositories';
import MemoConfigState, {
  type MemoConfigStateProps,
  type ThemePreset,
} from '../store/config/memoConfigState';
import SyncState from '../store/sync/syncState';

const THEME_ORDER: ThemePreset[] = ['light', 'dark', 'tetris'];

export function applyThemeToDocument(theme: ThemePreset = 'light'): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
}

const useConfig = () => {
  const [memoConfig, setMemoConfig] = useRecoilState(MemoConfigState);
  const setSyncState = useSetRecoilState(SyncState);

  const initMemoConfig = async () => {
    const repo = await getBlockRepository();
    const data = await repo.getConfig();
    const lastSyncedAt = await repo.getMeta<number>('lastSyncedAt');
    const resolvedConfig: MemoConfigStateProps = {
      ...data,
      theme: data.theme ?? 'light',
    };

    setMemoConfig(resolvedConfig);
    applyThemeToDocument(resolvedConfig.theme);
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

  const handleTheme = (theme?: ThemePreset) => {
    const current = memoConfig.theme ?? 'light';
    const nextTheme =
      theme ??
      THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length];
    const nextConfig: MemoConfigStateProps = {
      ...memoConfig,
      theme: nextTheme,
    };

    setMemoConfig(nextConfig);
    applyThemeToDocument(nextTheme);
    getBlockRepository()
      .then(repo => repo.setConfig(nextConfig))
      .catch(console.error);
  };

  return {
    memoConfig,
    initMemoConfig,
    handleSort,
    handleTheme,
  };
};

export default useConfig;
