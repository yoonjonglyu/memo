import React, { useEffect, useRef, useState } from 'react';
import { useRecoilState, useRecoilValue, useSetRecoilState } from 'recoil';

import ExitModal from '../components/organisms/ExitModal';
import SortSwitch from '../components/molecules/SortSwitch';
import type { BlockType } from '../domain/block';
import {
  BLOCK_TYPE_LIST,
  extractTagsFromBlocks,
} from '../domain/blockRegistry';
import LogPanel from '../features/log/LogPanel';
import MemoFeature from '../features/memo';
import MemoHeader from '../features/memo/MemoHeader';
import SettingFeature from '../features/setting';
import useBackButton from '../hooks/useBackButton';
import useConfig, { applyThemeToDocument } from '../hooks/useConfig';
import type { ThemePreset } from '../store/config/memoConfigState';
import MemoFilterState from '../store/memo/memoFilterState';
import { MemoListState } from '../store/memo/memoListState';
import SyncState from '../store/sync/syncState';

export interface IndexPageProps {}

const IndexPage: React.FC<IndexPageProps> = () => {
  const [isEdit, setIsEdit] = useState(false);
  const [isSetting, setIsSetting] = useState(false);
  const [isLog, setIsLog] = useState(false);
  const [isExitModal, setIsExitModal] = useState(false);
  const { memoConfig, handleSort, handleTheme, initMemoConfig } = useConfig();
  const setSyncState = useSetRecoilState(SyncState);
  const [filter, setFilter] = useRecoilState(MemoFilterState);
  const memoList = useRecoilValue(MemoListState);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const closeSettingModal = () => setIsSetting(false);
  const closeExitModal = () => setIsExitModal(false);
  const toggleLog = () => setIsLog(prev => !prev);

  useBackButton(() => {
    if (isSetting) {
      setIsSetting(false);
    } else if (isLog) {
      setIsLog(false);
    } else if (isEdit) {
      setIsEdit(false);
    } else {
      setIsExitModal(true);
    }
  });

  useEffect(() => {
    initMemoConfig();
  }, []);

  useEffect(() => {
    applyThemeToDocument(memoConfig.theme ?? 'light');
  }, [memoConfig.theme]);

  useEffect(() => {
    const handleOnline = () => {
      setSyncState(prev => ({
        ...prev,
        status: prev.status === 'offline' ? 'idle' : prev.status,
      }));
    };
    const handleOffline = () => {
      setSyncState(prev => ({
        ...prev,
        status: 'offline',
      }));
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setSyncState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleTypeFilter = (type: BlockType) => {
    setFilter(prev => {
      const exists = prev.types.includes(type);
      return {
        ...prev,
        types: exists
          ? prev.types.filter(t => t !== type)
          : [...prev.types, type],
      };
    });
  };

  const countByType = memoList.reduce<Record<string, number>>((acc, item) => {
    acc[item.type] = (acc[item.type] ?? 0) + 1;
    return acc;
  }, {});

  const availableTags = extractTagsFromBlocks(memoList);
  const currentTheme: ThemePreset = memoConfig.theme ?? 'light';
  const themeBadgeLabel: Record<ThemePreset, string> = {
    light: '☀️ Light',
    dark: '🌙 Dark',
    tetris: '🧱 Tetris',
  };

  return (
    // 1. 전체 배경: 테트리스 그리드 느낌의 아주 연한 회색 배경
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      {/* 2. 헤더 영역: 로고 컬러 라인이 들어간 상단 바 */}
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-md border-b-4 border-memo-o shadow-sm">
        <div className="max-w-5xl mx-auto">
          <MemoHeader
            handleEdit={() => setIsEdit(prev => !prev)}
            handleSetting={() => setIsSetting(prev => !prev)}
            handleLog={toggleLog}
          />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* 3. 메인 컨텐츠: 테트리스 블록들이 쌓이는 스테이지(Well) */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-hide">
          <div className="max-w-5xl mx-auto">
            {/* 상단 컨트롤: 4색 블록 필터 바 + 정렬 스위치 */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setFilter(prev => ({ ...prev, types: [], tag: null }))
                  }
                  className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-wider border rounded-tetris transition-colors ${
                    filter.types.length === 0 && !filter.tag
                      ? 'bg-gray-800 text-white border-gray-800'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-gray-400'
                  }`}
                >
                  ALL ({memoList.length})
                </button>
                {BLOCK_TYPE_LIST.map(def => {
                  const active = filter.types.includes(def.type);
                  const count = countByType[def.type] ?? 0;
                  return (
                    <button
                      key={def.type}
                      type="button"
                      onClick={() => toggleTypeFilter(def.type)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider border rounded-tetris transition-colors ${
                        active
                          ? 'bg-gray-800 text-white border-gray-800'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 ${def.bgClass}`} />
                      {def.label}
                      {count > 0 && (
                        <span className="opacity-70">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 정렬 스위치 + 테마 토글 배치 */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="theme-toggle"
                  onClick={() => handleTheme()}
                  className="px-3 py-1.5 text-xs font-bold bg-white border-2 border-gray-200 rounded-full hover:border-memo-o transition-all shadow-sm"
                  title="Switch theme preset"
                >
                  {themeBadgeLabel[currentTheme]}
                </button>
                <SortSwitch
                  sortType={memoConfig.sort}
                  onToggle={() => handleSort()}
                />
              </div>
            </div>

            {/* 로컬 즉시 검색 & #태그 필터 */}
            <div className="flex flex-wrap items-center gap-2 mb-6">
              <div className="relative flex-1 min-w-50 max-w-sm">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={filter.searchQuery}
                  onChange={e =>
                    setFilter(prev => ({
                      ...prev,
                      searchQuery: e.target.value,
                    }))
                  }
                  placeholder="Search blocks or #tags (Ctrl+K)"
                  aria-label="search-blocks"
                  className="w-full px-3 py-1.5 text-xs bg-white border-2 border-gray-200 focus:border-memo-o rounded-tetris"
                />
              </div>

              {availableTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {availableTags.map(tag => {
                    const selected = filter.tag === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setFilter(prev => ({
                            ...prev,
                            tag: selected ? null : tag,
                          }))
                        }
                        className={`px-2 py-1 text-[10px] font-bold rounded-tetris border ${
                          selected
                            ? 'bg-memo-o text-white border-memo-o'
                            : 'bg-white text-gray-500 border-gray-200 hover:border-memo-o'
                        }`}
                      >
                        #{tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <MemoFeature isEdit={isEdit} isLog={isLog} />
            </section>
          </div>
        </main>

        {/* 로그 패널 사이드바 */}
        <aside
          className={`
          transition-all duration-300 ease-in-out transform
          ${
            isLog
              ? 'translate-x-0 opacity-100'
              : 'translate-x-full opacity-0 pointer-events-none w-0'
          }
        `}
        >
          <LogPanel />
        </aside>
      </div>

      {/* 4. 설정 모달: 테트리스 블록이 겹쳐진 듯한 레이어링 처리 */}
      {isSetting && (
        <SettingFeature isModal={isSetting} closeModal={closeSettingModal} />
      )}
      {isExitModal && <ExitModal onClose={closeExitModal} />}
    </div>
  );
};

export default IndexPage;
