import { createComponent, createEffect, createMemo, createSignal, mergeProps, onCleanup, untrack } from 'solid-js';
import { bindPlugin, LinkHandler, Panel, Plugin, Registry, Style, usePlugin, type PanelProps, type PanelTab } from '@opencode/plugin/gui';
import { createPreviewFrame } from './frame';
import { isPreviewFileLink } from './file-links';
import fileIcon from './file-icon.svg?raw';
import { createExportToolbar, exportMessages } from './export-toolbar';
import exportStyles from './export-toolbar.css?inline';
import { ExportPDF, ExportLongImage } from './export-contract';
import { PreviewActions, type PreviewActionSurface } from './preview-actions';
import type { ExportFormat } from './export-types';
import { defaultErrorText, errorSVG, loadingStyles, loadingSVG, previewStateStyles } from './loading';

const FileIcon = Registry.define<{ id: string; extensions: readonly string[]; svg: string; lightSvg?: string }>('yuri.file-icon');

function linkPath(link: { href: string; base?: string }) {
  const href = link.href.split(/[?#]/, 1)[0];
  return link.base && !/^(?:[a-z]+:|\/)/i.test(href) ? `${link.base}/${href}` : href;
}

function Preview(props: PanelProps & { version: string; theme: 'light' | 'dark' }): HTMLElement {
  const ctx = usePlugin();
  const root = document.createElement('section');
  root.className = 'eficy-file-preview';
  root.dataset.eficyPreview = '';
  const loading = document.createElement('section');
  loading.className = 'eficy-file-loading';
  loading.setAttribute('role', 'status');
  loading.setAttribute('aria-live', 'polite');
  loading.setAttribute('aria-atomic', 'true');
  loading.innerHTML = `<div class="eficy-state-illustration">${loadingSVG}</div><div class="eficy-state-copy"><div class="eficy-state-content"></div></div>`;
  const title = document.createElement('p');
  title.className = 'eficy-loading-title';
  title.textContent = ctx.t('loading');
  const detail = document.createElement('p');
  detail.className = 'eficy-loading-detail';
  detail.textContent = ctx.t('loadingDetail');
  loading.querySelector('.eficy-state-content')!.append(title, detail);
  const errorSurface = document.createElement('section');
  errorSurface.className = 'eficy-file-error';
  errorSurface.setAttribute('role', 'alert');
  errorSurface.hidden = true;
  errorSurface.innerHTML = `<div class="eficy-state-illustration">${errorSVG}</div><div class="eficy-state-copy"><div class="eficy-state-content"></div></div>`;
  const errorTitle = document.createElement('p');
  errorTitle.className = 'eficy-loading-title';
  errorTitle.textContent = ctx.t('previewError');
  const status = document.createElement('p');
  status.className = 'eficy-file-status eficy-loading-detail';
  status.hidden = true;
  const retry = document.createElement('button');
  retry.className = 'eficy-file-retry';
  retry.type = 'button';
  retry.hidden = true;
  errorSurface.querySelector('.eficy-state-content')!.append(errorTitle, status, retry);
  const surface = document.createElement('div');
  surface.className = 'eficy-file-surface';
  root.append(loading, errorSurface, surface);
  const [attempt, setAttempt] = createSignal(0);
  retry.onclick = () => setAttempt(value => value + 1);
  onCleanup(() => { retry.onclick = null; });
  const path = createMemo(() => props.tab.file ?? '');
  const identity = createMemo(() => JSON.stringify([props.session.id, props.screen.file.root, path()]));
  const state = createMemo(() => props.screen.file.get(path()));
  const pdf = ctx.use(ExportPDF);
  const longImage = ctx.use(ExportLongImage);
  const previewActions = ctx.use(PreviewActions);

  createEffect(() => {
    identity();
    const retrying = attempt() > 0;
    const file = props.screen.file;
    const target = path();
    const initialState = untrack(state);
    let active = true;
    let hasContent = false;
    let runtimeError = false;
    let fileError = '';
    let busy = true;
    const [failure, setFailure] = createSignal('');
    const [readSettled, setReadSettled] = createSignal(false);
    const [mounted, setMounted] = createSignal<ReturnType<typeof createPreviewFrame>>();
    const [renderReady, setRenderReady] = createSignal(false);
    let frame: ReturnType<typeof createPreviewFrame> | undefined;
    title.textContent = ctx.t('loading');
    detail.textContent = ctx.t('loadingDetail');
    const refresh = () => {
      loading.hidden = hasContent || runtimeError || !!fileError;
      root.setAttribute('aria-busy', String(busy && !fileError));
      if (frame) frame.element.style.visibility = hasContent || runtimeError ? 'visible' : 'hidden';
      status.textContent = fileError;
      errorSurface.hidden = !fileError;
      status.hidden = !fileError;
      retry.hidden = !fileError;
    };
    refresh();
    void file.sync(target).then(() => {
      if (active) setReadSettled(true);
    }).catch((error: unknown) => {
      if (active) { setFailure(error instanceof Error ? error.message : String(error)); setReadSettled(true); }
    });
    // Let the real outer DOM paint before serializing and starting the inline runtime.
    let paint = requestAnimationFrame(() => {
      if (!active) return;
      paint = requestAnimationFrame(() => {
        if (!active) return;
        frame = createPreviewFrame({
          version: props.version,
          theme: props.theme,
          loadingText: {
            initial: ctx.t('preparing'), compiling: ctx.t('compiling'), dependencies: ctx.t('dependencies'),
            rendering: ctx.t('rendering'), detail: ctx.t('loadingDetail'),
          },
          errorText: { title: ctx.t('previewError'), retry: ctx.t('retry'), frameBoundary: ctx.t('frameBoundary') },
          onReadyChange: setRenderReady,
          onStatus: value => {
            if (!active) return;
            if (value.status === 'loading') {
              if (value.restart) hasContent = false;
              title.textContent = value.title;
              runtimeError = false;
              busy = true;
            } else {
              hasContent = value.status === 'committed' || value.hasContent;
              runtimeError = value.status === 'error';
              busy = false;
            }
            refresh();
          },
          openLink: (href, background) => {
            const file = props.screen.file;
            const current = file.resolve(path());
            const absolute = file.absolute(current) ? current : `${file.root}/${current}`;
            const base = absolute.slice(0, Math.max(absolute.lastIndexOf('/'), absolute.lastIndexOf('\\')) + 1);
            return ctx.links.open({ href, base, session: props.session, background });
          },
        });
        refresh();
        surface.append(frame.element);
        setMounted(frame);
      });
    });
    onCleanup(() => {
      active = false;
      cancelAnimationFrame(paint);
      file.unwatch(target);
      frame?.dispose();
      frame?.element.remove();
    });
    createEffect(() => {
      const current = mounted();
      if (current) current.element.title = ctx.t('preview');
      retry.textContent = ctx.t('retry');
      errorTitle.textContent = ctx.t('previewError');
    });
    createEffect(() => {
      const current = mounted();
      if (!current) return;
      const actions = previewActions();
      let actionSurface: PreviewActionSurface | undefined;
      const toolbar = createExportToolbar({ t: (key, params) => ctx.t(key, params), onError: message => {
        ctx.toast?.show({ title: ctx.t('exportFailureTitle'), description: message, variant: 'error' });
      }, run: async (format, progress, signal) => {
        signal = actionSurface ? AbortSignal.any([signal, actionSurface.signal]) : signal;
        const filename = (path().split(/[\\/]/).at(-1) || 'report').replace(/\.eficy$/i, '') + '.' + format;
        const capture = () => actionSurface
          ? actionSurface.snapshot({ onProgress: progress, signal })
          : current.snapshot(progress, signal);
        if (format === 'html') {
          progress({ stage: 'encoding' });
          await new Promise(resolve => setTimeout(resolve, 0));
          signal.throwIfAborted();
          const content = current.exportHTML(filename);
          progress({ stage: 'saving' });
          signal.throwIfAborted();
          const saved = await ctx.system.save({ name: filename, content });
          return { status: saved ? 'saved' : 'cancelled' };
        }
        const read = format === 'pdf' ? pdf : longImage;
        const capability = read();
        if (capability.status !== 'active' || capability.value.version !== 1) {
          throw Object.assign(new Error('Export is no longer available.'), { code: 'EXPORT_UNSUPPORTED' });
        }
        const live = capability.value.livePreview ? await current.measure(progress, signal) : undefined;
        try {
          const snapshot = live?.snapshot ?? await capture();
          if (live) signal = AbortSignal.any([signal, live.signal]);
          signal.throwIfAborted();
          const latest = read();
          if (latest.status !== 'active' || latest.generation !== capability.generation || latest.value !== capability.value) {
            throw new DOMException('Export is no longer available.', 'AbortError');
          }
          const client = latest.value;
          const limits = client.limits;
          const maxPixels = live ? limits.maxLivePixels ?? limits.maxPixels : limits.maxPixels;
          if (snapshot.width > limits.maxWidth || snapshot.height > limits.maxHeight || snapshot.width * snapshot.height > maxPixels
            || ('html' in snapshot && new TextEncoder().encode(snapshot.html).byteLength > limits.maxHTMLBytes)) {
            throw Object.assign(new Error('The report exceeds this device’s export limits.'), { code: 'EXPORT_TOO_LARGE' });
          }
          const options = { signal, onProgress: (event: Parameters<typeof progress>[0]) => {
            if (event.stage === 'encoding' || event.stage === 'saving') live?.restore();
            progress(event);
          } };
          if (format === 'pdf' && 'exportPDF' in client) return await client.exportPDF({ snapshot, filename, pageSize: 'a4' }, options);
          if (format === 'png' && 'exportLongImage' in client) return await client.exportLongImage({ snapshot, filename }, options);
          throw Object.assign(new Error('This export format is unavailable.'), { code: 'EXPORT_UNSUPPORTED' });
        } finally { live?.restore(); }
      } });
      onCleanup(() => toolbar.dispose());
      const hosted = actions.status === 'active' && actions.value.version === 1;
      if (hosted) {
        onCleanup(actions.value.register({
          element: current.element,
          capture: ({ onProgress, signal }) => current.snapshot(onProgress ?? (() => {}), signal),
          render: surface => {
            actionSurface = surface;
            toolbar.element.classList.add('eficy-export-toolbar-hosted');
            surface.signal.addEventListener('abort', toolbar.dispose, { once: true });
            onCleanup(() => surface.signal.removeEventListener('abort', toolbar.dispose));
            return toolbar.element;
          },
        }));
      }
      const availability = (format: ExportFormat, active: boolean) => {
        const visible = toolbar.setAvailable(format, active);
        if (!hosted) {
          if (visible) root.append(toolbar.element);
          else toolbar.element.remove();
        }
        onCleanup(() => toolbar.cancel(format));
      };
      availability('html', true);
      createEffect(() => { const live = pdf(); availability('pdf', live.status === 'active' && live.value.version === 1); });
      createEffect(() => { const live = longImage(); availability('png', live.status === 'active' && live.value.version === 1); });
      createEffect(() => toolbar.setReady(renderReady()));
      createEffect(() => toolbar.refresh());
    });
    const source = createMemo(() => {
      const current = state();
      return current?.loaded && !current.error && !current.notFound ? current.content?.content : undefined;
    });
    createEffect(() => {
      const value = source();
      const current = mounted();
      if (value !== undefined) {
        if (!hasContent && !runtimeError) title.textContent = ctx.t('preparing');
        current?.update(value);
      }
    });
    createEffect(() => {
      const current = state();
      const staleError = retrying && !readSettled() && current === initialState;
      fileError = failure() || (staleError ? '' : current?.error || (current?.notFound ? ctx.t('missing') : ''));
      if (!current?.loaded && !hasContent) title.textContent = ctx.t('loading');
      refresh();
    });
  });
  return root;
}

export function createGuiPlugin(options: { version: string; extension: string; priority: number; label: string; theme?: 'light' | 'dark' }) {
return Plugin.define({
  i18n: {
    en: { ...exportMessages.en, retry: 'Retry', previewError: 'Preview unavailable', frameBoundary: 'This file contains HTML document tags or scripts. Eficy expects a TSX component: remove <html>, <head>, <body> and <script>, and keep export default.', preview: `${options.label} preview`, loading: 'Loading Eficy file…', missing: 'Eficy file not found', preparing: 'Preparing preview', compiling: 'Preparing page', dependencies: 'Loading components and styles', rendering: 'Rendering preview', loadingDetail: 'The first load may take a moment. Your preview will appear when ready.' },
    zh: { ...exportMessages.zh, retry: defaultErrorText.retry, previewError: defaultErrorText.title, frameBoundary: defaultErrorText.frameBoundary, preview: `${options.label} 预览`, loading: '正在加载 Eficy 文件…', missing: '找不到 Eficy 文件', preparing: '正在准备预览', compiling: '正在准备页面', dependencies: '正在加载组件与样式', rendering: '正在呈现预览', loadingDetail: '首次加载可能需要一些时间，准备完成后会自动显示。' },
  },
  setup(ctx) {
    ctx.add(FileIcon, { id: ctx.id, extensions: [options.extension.split('.').at(-1)!], svg: fileIcon });
    ctx.add(Style, exportStyles);
    const View = bindPlugin((props: PanelProps) => createComponent(Preview, mergeProps(props, { version: options.version, theme: options.theme ?? 'dark' })));
    const tabs = new Map<string, PanelTab>();
    ctx.add(Style, `${loadingStyles('.eficy-file-loading')}${previewStateStyles('.eficy-file-error')}.eficy-file-loading,.eficy-file-error{position:absolute;min-height:100%}.eficy-file-error{z-index:1}.eficy-file-preview{position:relative;height:100%;min-height:0;display:flex;flex-direction:column;color:inherit}.eficy-file-surface{flex:1;min-height:0;display:flex}.eficy-file-surface>iframe{width:100%;height:100%;min-height:240px;border:0;flex:1}`);
    ctx.add(LinkHandler, {
      priority: options.priority,
      match: (link) => isPreviewFileLink(link.href, options.extension),
      exists: (link) => {
        const file = ctx.screen.current()?.file;
        return file ? file.exists(file.resolve(linkPath(link))) : false;
      },
      open: (link) => {
        const screen = ctx.screen.current();
        const session = link.session ?? ctx.sessions.current();
        if (!screen || !session) return;
        ctx.layout.open(`${ctx.id}:${screen.file.resolve(linkPath(link))}`, session, { background: link.background });
      },
    });
    ctx.add(Panel, {
      id: 'preview', region: 'side', mobile: { title: options.label, order: 46, kind: 'menu' },
      list: ({ open }) => {
        const wanted = new Set(open.filter((path) => path.endsWith(options.extension)));
        for (const path of tabs.keys()) if (!wanted.has(path)) tabs.delete(path);
        return [...wanted].map((path) => {
          let tab = tabs.get(path);
          if (!tab) {
            tab = { id: path, title: path.split('/').at(-1) ?? path, file: path, closable: 'compact' };
            tabs.set(path, tab);
          }
          return tab;
        });
      },
      render: (props) => createComponent(View, props),
    });
  },
});
}
