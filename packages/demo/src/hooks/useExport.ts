import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { download } from 'isa-util';
import { useRecoilValue } from 'recoil';

import type { BlockEntity } from '../domain/block';
import { getBlockDefinition } from '../domain/blockRegistry';
import { createBackupPayload } from '../domain/migration';
import { getBlockRepository } from '../repositories';
import { FlowLogState } from '../store/log/flowLogState';

export interface UseExportProps {}

const useExport = () => {
  const flowLogs = useRecoilValue(FlowLogState);

  const convertToMarkdown = (data: Array<BlockEntity>) => {
    return data.reduce((result, block) => {
      return result + getBlockDefinition(block.type).toMarkdown(block);
    }, `# memo\n\n`);
  };

  const convertToHTML = (data: Array<BlockEntity>) => {
    return data.reduce((result, block) => {
      return result + getBlockDefinition(block.type).toHtml(block);
    }, '');
  };

  const blobToText = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(blob);
    });
  };

  const saveAndShare = async (
    content: Blob,
    fileName: string,
    mimeType: string
  ) => {
    if (Capacitor.isNativePlatform()) {
      try {
        const textData = await blobToText(content);
        const fullFileName = `${fileName}.${mimeType}`;

        const result = await Filesystem.writeFile({
          path: fullFileName,
          data: textData,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        await Share.share({
          title: 'Export Memo',
          url: result.uri,
        });
      } catch (error) {
        console.error('Native export failed', error);
      }
    } else {
      download(content, fileName, mimeType);
    }
  };

  const exportHTML = async () => {
    const repo = await getBlockRepository();
    const blocks = await repo.getAllBlocks();
    const data = new Blob(
      [
        `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memo Export</title>
    <style>
        :root {
            --bg-color: #f8f9fa;
            --card-bg: #ffffff;
            --text-main: #212529;
            --text-muted: #6c757d;
            --accent-color: #4dabf7;
            --border-radius: 12px;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background-color: var(--bg-color);
            color: var(--text-main);
            margin: 0;
            padding: 20px;
            line-height: 1.6;
        }
        header {
            max-width: 800px;
            margin: 0 auto 30px;
            text-align: center;
        }
        header h1 {
            font-size: 1.8rem;
            color: var(--text-main);
            font-weight: 800;
        }
        main {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 20px;
            max-width: 1000px;
            margin: 0 auto;
        }
        section {
            background: var(--card-bg);
            border-radius: var(--border-radius);
            padding: 20px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.05);
            border: 1px solid rgba(0,0,0,0.08);
            display: flex;
            flex-direction: column;
            max-height: 300px;
            overflow-y: auto;
        }
        textarea {
            width: 100%;
            border: none;
            resize: none;
            font-family: inherit;
            font-size: 1rem;
            color: var(--text-main);
            outline: none;
            padding: 0;
            background: transparent;
        }
        ul, ol {
            margin: 0;
            padding: 0;
            list-style: none;
        }
        li {
            padding: 8px 12px;
            margin-bottom: 6px;
            background: #f1f3f5;
            border-radius: 6px;
            font-size: 0.95rem;
        }
        ol li {
            background: transparent;
            border-bottom: 1px solid #eee;
            border-radius: 0;
            padding-left: 4px;
        }
        @media screen and (max-width: 480px) {
            main { grid-template-columns: 1fr; }
            body { padding: 15px; }
        }
    </style>
</head>
<body>
    <header>
        <h1>My Memos</h1>
    </header>
    <main>
        ${convertToHTML(blocks)}
    </main>
</body>
</html>`,
      ],
      {
        type: 'text/plain',
      }
    );
    saveAndShare(data, `memoflow_${Date.now()}`, 'html');
  };

  const exportJSON = async () => {
    const repo = await getBlockRepository();
    const [allBlocks, config, deviceId] = await Promise.all([
      repo.getAllBlocks({ includeDeleted: true }),
      repo.getConfig(),
      repo.getMeta<string>('deviceId'),
    ]);
    const payload = createBackupPayload(
      allBlocks,
      config,
      deviceId ?? undefined,
      flowLogs
    );
    const data = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'text/plain',
    });
    saveAndShare(data, `memoflow_${Date.now()}`, 'json');
  };

  const exportMD = async () => {
    const repo = await getBlockRepository();
    const blocks = await repo.getAllBlocks();
    const data = new Blob(['\ufeff' + convertToMarkdown(blocks)], {
      type: 'text/plain',
    });
    saveAndShare(data, `memoflow_${Date.now()}`, 'md');
  };

  return {
    exportHTML,
    exportJSON,
    exportMD,
  };
};

export default useExport;
