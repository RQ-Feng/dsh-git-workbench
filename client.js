window.__ModuleLoader__.load({
  id: '@rq-feng/dsh-git-workbench',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback, useMemo } = React
    const PANEL_ID = 'rq-feng-git-workbench'
    const ROUTE_EVENT = 'rq-feng-git-workbench:navigate'
    // Keep the editor route in module state instead of the host's location.hash.
    // The desktop router also owns location.hash and can overwrite it while a
    // panel is open, which made clicks appear to do nothing. State also keeps
    // the selected commit/file when the panel is hidden and shown again.
    let currentRoute = { view: 'changes' }
    /* <style:start> */
    const STYLES = "/* dsh-git-workbench — Git workbench inside DeepSeek Harness.\n   Everything is scoped under .vsg-root so host panels stay untouched. */\n.vsg-root {\n  --vsg-bg: var(--dsw-alias-bg-base, #1e1e1e);\n  --vsg-side: var(--dsw-alias-bg-layer-1, #252526);\n  --vsg-raise: var(--dsw-alias-bg-layer-2, #2d2d30);\n  --vsg-editor: var(--dsw-alias-bg-base, #1e1e1e);\n  --vsg-hover: color-mix(in srgb, var(--dsw-alias-label-primary, #cccccc) 8%, transparent);\n  --vsg-active: color-mix(in srgb, var(--dsw-alias-brand-primary, #007acc) 18%, transparent);\n  --vsg-border: var(--dsw-alias-border-l1, #3c3c3c);\n  --vsg-border-soft: color-mix(in srgb, var(--vsg-border) 55%, transparent);\n  --vsg-text: var(--dsw-alias-label-primary, #cccccc);\n  --vsg-muted: var(--dsw-alias-label-secondary, #8b949e);\n  --vsg-accent: var(--dsw-alias-brand-primary, #3794ff);\n  --vsg-primary: #007acc;\n  --vsg-primary-hover: #006bb3;\n  --vsg-add: rgba(46, 160, 67, .22);\n  --vsg-add-strong: rgba(46, 160, 67, .42);\n  --vsg-del: rgba(248, 81, 73, .2);\n  --vsg-del-strong: rgba(248, 81, 73, .4);\n  --vsg-green: var(--dsw-alias-state-success-primary, #3fb950);\n  --vsg-red: var(--dsw-alias-state-error-primary, #f85149);\n  --vsg-orange: var(--dsw-alias-state-warn-primary, #d29922);\n  --vsg-purple: #a371f7;\n  --vsg-blue: #3794ff;\n  --vsg-mono: \"Cascadia Code\", \"JetBrains Mono\", \"SFMono-Regular\", Consolas, \"Liberation Mono\", Menlo, monospace;\n  display: flex; flex-direction: column; width: 100%; height: 100%; min-height: 0; min-width: 0; flex: 1;\n  background: var(--vsg-bg); color: var(--vsg-text); font-family: var(--dsw-font-sans, \"Segoe UI\", system-ui, -apple-system, sans-serif);\n  font-size: 13px; line-height: 1.45; position: relative; overflow: hidden; border-radius: inherit;\n}\n.vsg-root *, .vsg-root *::before, .vsg-root *::after { box-sizing: border-box; }\n.vsg-root button, .vsg-root input, .vsg-root textarea { font: inherit; color: inherit; }\n.vsg-root button { cursor: pointer; }\n.vsg-root button:disabled { cursor: default; opacity: .5; }\n.vsg-root a { color: var(--vsg-accent); }\n.vsg-root code { font-family: var(--vsg-mono); font-size: .92em; background: var(--vsg-hover); padding: 1px 5px; border-radius: 4px; }\n.vsg-root ::-webkit-scrollbar { width: 10px; height: 10px; }\n.vsg-root ::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--vsg-text) 20%, transparent); border-radius: 6px; border: 2px solid transparent; background-clip: padding-box; }\n.vsg-root ::-webkit-scrollbar-thumb:hover { background: color-mix(in srgb, var(--vsg-text) 34%, transparent); border: 2px solid transparent; background-clip: padding-box; }\n.vsg-root ::-webkit-scrollbar-corner { background: transparent; }\n.vsg-icon { display: inline-block; flex: none; vertical-align: middle; }\n.vsg-grow { flex: 1 1 auto; min-width: 0; }\n.vsg-muted { color: var(--vsg-muted); }\n.vsg-small { font-size: 11.5px; }\n.vsg-strong { font-weight: 600; }\n.vsg-mono { font-family: var(--vsg-mono); }\n.vsg-ellipsis { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }\n.vsg-mb { margin-bottom: 14px; }\n\n/* activity bar icon */\n.vsg-act-icon { display: inline-flex; align-items: center; justify-content: center; transition: color .15s; }\n\n/* shell */\n.vsg-body { display: flex; flex: 1; min-height: 0; min-width: 0; overflow: hidden; }\n.vsg-sidebar { display: flex; flex: none; min-width: 0; background: var(--vsg-side); border-right: 1px solid var(--vsg-border); position: relative; }\n.vsg-mainarea { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; background: var(--vsg-editor); }\n.vsg-sash { flex: none; width: 4px; cursor: col-resize; margin-left: -2px; margin-right: -2px; z-index: 5; transition: background .12s; }\n.vsg-sash:hover, body.vsg-resizing .vsg-sash { background: var(--vsg-accent); }\n.vsg-sash-h { display: none; }\nbody.vsg-resizing { cursor: col-resize !important; user-select: none !important; }\n.vsg-editor { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; position: relative; }\n.vsg-center-fill { display: flex; align-items: center; justify-content: center; flex: 1; min-height: 180px; padding: 24px; }\n\n/* shared controls */\n.vsg-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 28px; padding: 0 11px; border: 1px solid var(--vsg-border); border-radius: 5px; background: var(--vsg-raise); font-size: 12.5px; white-space: nowrap; transition: background .12s, border-color .12s; }\n.vsg-btn:hover:not(:disabled) { background: var(--vsg-hover); border-color: color-mix(in srgb, var(--vsg-text) 28%, transparent); }\n.vsg-btn-primary { background: var(--vsg-primary); border-color: transparent; color: #fff !important; font-weight: 600; }\n.vsg-btn-primary:hover:not(:disabled) { background: var(--vsg-primary-hover); border-color: transparent; }\n.vsg-btn-sm { height: 25px; padding: 0 8px; font-size: 12px; }\n.vsg-btn-ghost { background: transparent; border-color: transparent; }\n.vsg-btn-danger-ghost { background: transparent; border-color: transparent; color: var(--vsg-red) !important; }\n.vsg-btn-danger-ghost:hover:not(:disabled) { background: var(--vsg-del); border-color: transparent; }\n.vsg-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: none; background: transparent; border-radius: 4px; color: var(--vsg-muted); flex: none; }\n.vsg-iconbtn:hover:not(:disabled) { background: var(--vsg-hover); color: var(--vsg-text); }\n.vsg-linkbtn { display: inline-flex; align-items: center; gap: 4px; border: none; background: transparent; color: var(--vsg-accent) !important; padding: 2px 4px; border-radius: 4px; font-size: 12px; text-decoration: none; white-space: nowrap; }\n.vsg-linkbtn:hover { background: var(--vsg-active); text-decoration: none; }\n.vsg-seg { display: inline-flex; border: 1px solid var(--vsg-border); border-radius: 5px; overflow: hidden; background: var(--vsg-side); flex: none; }\n.vsg-seg button { display: inline-flex; align-items: center; gap: 5px; border: none; background: transparent; height: 23px; padding: 0 9px; font-size: 11.5px; color: var(--vsg-muted); white-space: nowrap; }\n.vsg-seg button + button { border-left: 1px solid var(--vsg-border); }\n.vsg-seg button:hover { color: var(--vsg-text); }\n.vsg-seg button.active { background: var(--vsg-active); color: var(--vsg-accent); font-weight: 600; }\n.vsg-badge { display: inline-flex; align-items: center; height: 18px; padding: 0 6px; border-radius: 9px; font-size: 10.5px; font-weight: 600; white-space: nowrap; line-height: 1; }\n.vsg-tone-gray.vsg-badge, .vsg-badge.vsg-tone-gray { background: var(--vsg-hover); color: var(--vsg-muted); }\n.vsg-badge.vsg-tone-green { background: color-mix(in srgb, var(--vsg-green) 18%, transparent); color: var(--vsg-green); }\n.vsg-badge.vsg-tone-red { background: color-mix(in srgb, var(--vsg-red) 18%, transparent); color: var(--vsg-red); }\n.vsg-badge.vsg-tone-orange { background: color-mix(in srgb, var(--vsg-orange) 20%, transparent); color: var(--vsg-orange); }\n.vsg-badge.vsg-tone-blue { background: color-mix(in srgb, var(--vsg-blue) 20%, transparent); color: var(--vsg-blue); }\n.vsg-badge.vsg-tone-purple { background: color-mix(in srgb, var(--vsg-purple) 20%, transparent); color: var(--vsg-purple); }\n.vsg-spinner { width: 18px; height: 18px; display: inline-block; border: 2px solid color-mix(in srgb, var(--vsg-text) 18%, transparent); border-top-color: var(--vsg-accent); border-radius: 50%; animation: vsg-spin .7s linear infinite; flex: none; }\n.vsg-spinner-sm { width: 12px; height: 12px; border-width: 1.6px; }\n@keyframes vsg-spin { to { transform: rotate(360deg); } }\n.vsg-loading { display: flex; align-items: center; justify-content: center; gap: 9px; padding: 30px 18px; color: var(--vsg-muted); font-size: 12.5px; }\n.vsg-empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 42px 24px; gap: 9px; max-width: 520px; margin: auto; }\n.vsg-empty-icon { width: 70px; height: 70px; display: flex; align-items: center; justify-content: center; border-radius: 18px; background: var(--vsg-active); color: var(--vsg-accent); margin-bottom: 6px; }\n.vsg-empty-title { font-size: 15px; font-weight: 600; color: var(--vsg-text); }\n.vsg-empty-desc { color: var(--vsg-muted); font-size: 12.5px; line-height: 1.65; max-width: 380px; }\n.vsg-notice { display: flex; align-items: flex-start; gap: 7px; padding: 9px 11px; border-radius: 6px; font-size: 12px; line-height: 1.5; }\n.vsg-notice-warn { background: color-mix(in srgb, var(--vsg-orange) 12%, transparent); color: var(--vsg-orange); }\n.vsg-notice-error { background: color-mix(in srgb, var(--vsg-red) 12%, transparent); color: var(--vsg-red); margin: 12px; }\n.vsg-count { display: inline-flex; align-items: center; justify-content: center; min-width: 19px; height: 18px; padding: 0 6px; border-radius: 9px; background: var(--vsg-hover); color: var(--vsg-muted); font-size: 11px; font-weight: 600; line-height: 1; }\n.vsg-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }\n.vsg-trigger { display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 5px; background: color-mix(in srgb, var(--vsg-blue) 15%, transparent); color: var(--vsg-blue); font-family: var(--vsg-mono); font-size: 11.5px; }\n.vsg-job-chip, .vsg-label-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 5px; background: var(--vsg-hover); font-size: 11.5px; }\n.vsg-label-chip { border-radius: 10px; color: var(--vsg-orange); background: color-mix(in srgb, var(--vsg-orange) 12%, transparent); }\n.vsg-info-strip { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 7px; background: color-mix(in srgb, var(--vsg-blue) 10%, transparent); color: var(--vsg-text); font-size: 12.5px; line-height: 1.5; }\n.vsg-info-strip .vsg-icon { color: var(--vsg-accent); }\n\n/* sidebar: source control */\n.vsg-scm { display: flex; flex-direction: column; flex: 1; width: 100%; min-width: 0; min-height: 0; }\n.vsg-scm-header { display: flex; align-items: center; justify-content: space-between; height: 42px; padding: 0 10px 0 16px; flex: none; }\n.vsg-scm-title { font-size: 11.5px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--vsg-muted); }\n.vsg-scm-tools { display: flex; gap: 1px; }\n.vsg-scm-repo { display: flex; align-items: center; gap: 8px; padding: 0 12px 9px 16px; color: var(--vsg-muted); flex: none; }\n.vsg-scm-repoinfo { flex: 1; min-width: 0; }\n.vsg-scm-reponame { font-weight: 700; font-size: 13px; color: var(--vsg-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.vsg-scm-repoinfo .vsg-muted { font-size: 11px; }\n.vsg-branch-pill { display: inline-flex; align-items: center; gap: 4px; max-width: 130px; padding: 2px 8px; border-radius: 10px; background: var(--vsg-active); color: var(--vsg-accent); font-size: 11px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: none; }\n.vsg-branch-glyph { font-size: 14px; line-height: 1; }\n.vsg-commit-box { margin: 0 12px 10px; border: 1px solid var(--vsg-border); border-radius: 5px; background: var(--vsg-bg); flex: none; overflow: visible; transition: border-color .15s, box-shadow .15s; }\n.vsg-commit-box:focus-within { border-color: var(--vsg-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--vsg-accent) 20%, transparent); }\n.vsg-commit-input { display: block; width: 100%; resize: vertical; min-height: 50px; max-height: 140px; border: none; outline: none; background: transparent; padding: 8px 10px; font-size: 12.5px; line-height: 1.5; }\n.vsg-commit-input::placeholder { color: color-mix(in srgb, var(--vsg-muted) 75%, transparent); }\n.vsg-commit-actions { position: relative; display: flex; align-items: center; gap: 6px; padding: 4px 5px 5px 5px; }\n.vsg-commit-more { width: 24px; height: 24px; }\n.vsg-commit-hint { font-size: 11px; color: var(--vsg-muted); white-space: nowrap; }\n.vsg-commit-btn { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 26px; padding: 0; border: none; border-radius: 4px; background: var(--vsg-primary); color: #fff !important; flex: none; transition: background .12s; }\n.vsg-commit-btn:hover:not(:disabled) { background: var(--vsg-primary-hover); }\n.vsg-commit-btn:disabled { background: color-mix(in srgb, var(--vsg-border) 70%, transparent); color: var(--vsg-muted) !important; cursor: default; }\n.vsg-commit-btn:focus-visible, .vsg-commit-more:focus-visible { outline: 1px solid var(--vsg-accent); outline-offset: 1px; }\n.vsg-amend-banner { display: flex; align-items: center; gap: 6px; padding: 5px 7px 4px 9px; border-bottom: 1px solid var(--vsg-border-soft); border-radius: 4px 4px 0 0; background: color-mix(in srgb, var(--vsg-primary) 16%, transparent); color: var(--vsg-text); font-size: 11.5px; }\n.vsg-amend-banner > .vsg-icon { color: #4fc1ff; flex: none; }\n.vsg-amend-banner code { margin-left: 5px; padding: 1px 4px; border-radius: 3px; background: rgba(0,0,0,.24); color: #9cdcfe; font-family: var(--vsg-mono); font-size: 10.5px; }\n.vsg-amend-chip { display: inline-flex; align-items: center; height: 19px; padding: 0 6px; border-radius: 3px; background: color-mix(in srgb, var(--vsg-primary) 24%, transparent); color: #75beff; font-family: var(--vsg-mono); font-size: 10.5px; font-weight: 600; letter-spacing: .02em; }\n.vsg-menu { background: #252526; border: 1px solid #454545; border-radius: 6px; box-shadow: 0 6px 18px rgba(0,0,0,.48); padding: 4px; color: var(--vsg-text); }\n.vsg-commit-menu { position: absolute; top: calc(100% + 5px); left: 0; z-index: 70; width: 266px; max-width: calc(100vw - 42px); }\n.vsg-menu-item { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 28px; padding: 4px 9px; border: none; border-radius: 3px; background: transparent; color: var(--vsg-text); text-align: left; font-size: 12.5px; white-space: nowrap; }\n.vsg-menu-item:hover:not(:disabled), .vsg-menu-item:focus-visible { background: #04395e; color: #fff; outline: none; }\n.vsg-menu-item:disabled { opacity: .42; cursor: default; }\n.vsg-menu-item .vsg-icon { flex: none; }\n.vsg-menu-key { color: var(--vsg-muted); font-size: 10.5px; }\n.vsg-menu-item:hover .vsg-menu-key { color: #c9d8e3; }\n.vsg-menu-sep { height: 1px; margin: 4px 3px; background: #454545; }\n.vsg-check { display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; color: var(--vsg-muted); cursor: pointer; user-select: none; }\n.vsg-check input { accent-color: var(--vsg-accent); margin: 0; width: 13px; height: 13px; }\n.vsg-filter { display: flex; align-items: center; gap: 6px; margin: 0 12px 8px; height: 28px; padding: 0 7px; border: 1px solid transparent; border-radius: 5px; background: var(--vsg-bg); color: var(--vsg-muted); flex: none; }\n.vsg-filter:focus-within { border-color: var(--vsg-accent); }\n.vsg-filter input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; background: transparent; font-size: 12px; color: var(--vsg-text); }\n.vsg-filter input::placeholder { color: var(--vsg-muted); }\n.vsg-scm-scroll { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding-bottom: 10px; }\n.vsg-clean { display: flex; align-items: center; gap: 10px; margin: 8px 12px 6px; padding: 11px 12px; border: 1px dashed var(--vsg-border); border-radius: 7px; font-size: 12.5px; }\n.vsg-clean-icon { display: flex; align-items: center; justify-content: center; width: 34px; height: 34px; border-radius: 50%; background: color-mix(in srgb, var(--vsg-green) 15%, transparent); color: var(--vsg-green); flex: none; }\n.vsg-clean .vsg-muted { font-size: 11.5px; margin-top: 1px; }\n.vsg-section { margin-top: 1px; }\n.vsg-section-head { display: flex; align-items: center; gap: 4px; height: 27px; padding: 0 7px 0 6px; cursor: pointer; user-select: none; }\n.vsg-section-head:hover { background: var(--vsg-hover); }\n.vsg-section-head:focus-visible { outline: 1px solid var(--vsg-accent); outline-offset: -1px; }\n.vsg-chevron { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; color: var(--vsg-muted); transition: transform .12s; transform: rotate(-90deg); }\n.vsg-chevron.open { transform: rotate(0deg); }\n.vsg-section-title { font-size: 11.5px; font-weight: 700; letter-spacing: .025em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.vsg-section-head .vsg-iconbtn { width: 21px; height: 21px; }\n.vsg-section-body { padding-bottom: 3px; }\n.vsg-file-row { display: flex; align-items: center; gap: 5px; height: 24px; padding: 0 10px 0 24px; cursor: pointer; position: relative; font-size: 12.5px; }\n.vsg-file-row:hover, .vsg-file-row.active { background: var(--vsg-active); }\n.vsg-file-row:focus-visible { outline: 1px solid var(--vsg-accent); outline-offset: -1px; }\n.vsg-file-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.vsg-file-dir { color: var(--vsg-muted); font-size: 11px; margin-left: 6px; }\n.vsg-orig { color: var(--vsg-muted); text-decoration: line-through; }\n.vsg-row-actions { display: none; align-items: center; gap: 0; flex: none; }\n.vsg-file-row:hover .vsg-row-actions, .vsg-file-row:focus-within .vsg-row-actions { display: inline-flex; }\n.vsg-file-row:hover .vsg-code, .vsg-file-row:focus-within .vsg-code { display: none; }\n.vsg-rowbtn { width: 20px; height: 20px; }\n.vsg-code { display: inline-flex; align-items: center; justify-content: center; width: 16px; flex: none; font-family: var(--vsg-mono); font-size: 11.5px; font-weight: 700; text-align: center; }\n.vsg-code.vsg-tone-green, .vsg-tone-green.vsg-dot { color: var(--vsg-green); }\n.vsg-code.vsg-tone-orange { color: var(--vsg-orange); }\n.vsg-code.vsg-tone-red { color: var(--vsg-red); }\n.vsg-code.vsg-tone-blue { color: var(--vsg-blue); }\n.vsg-code.vsg-tone-gray { color: var(--vsg-muted); }\n.vsg-file-icon { flex: none; color: var(--vsg-muted); }\n.vsg-file-icon.vsg-tone-green { color: var(--vsg-green); }\n.vsg-file-icon.vsg-tone-orange { color: var(--vsg-orange); }\n.vsg-file-icon.vsg-tone-red { color: var(--vsg-red); }\n.vsg-file-icon.vsg-tone-blue { color: #75beff; }\n.vsg-file-icon.vsg-tone-purple { color: #c586c0; }\n.vsg-side-empty { padding: 12px 16px 14px 31px; color: var(--vsg-muted); font-size: 12px; }\n.vsg-history-list { padding: 1px 0 4px; }\n.vsg-commit-row { display: flex; align-items: stretch; gap: 6px; padding: 4px 10px 4px 10px; cursor: pointer; min-width: 0; }\n.vsg-commit-row:hover, .vsg-commit-row.active { background: var(--vsg-active); }\n.vsg-commit-row:focus-visible { outline: 1px solid var(--vsg-accent); outline-offset: -1px; }\n.vsg-graph { width: 18px; display: flex; justify-content: center; position: relative; flex: none; }\n.vsg-graph-line { position: absolute; top: -5px; bottom: -5px; width: 1.5px; background: color-mix(in srgb, var(--vsg-accent) 38%, transparent); }\n.vsg-graph-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--vsg-accent); margin-top: 5px; position: relative; z-index: 1; box-shadow: 0 0 0 2px var(--vsg-side); }\n.vsg-commit-row.active .vsg-graph-dot { box-shadow: 0 0 0 2px var(--vsg-side), 0 0 0 4px color-mix(in srgb, var(--vsg-accent) 35%, transparent); }\n.vsg-commit-summary { min-width: 0; flex: 1; }\n.vsg-commit-subject { font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.vsg-commit-meta { display: flex; align-items: center; gap: 7px; margin-top: 1px; color: var(--vsg-muted); font-size: 10.5px; white-space: nowrap; overflow: hidden; }\n.vsg-commit-meta > span { overflow: hidden; text-overflow: ellipsis; flex-shrink: 1; }\n.vsg-commit-meta > span:first-child { font-family: var(--vsg-mono); flex-shrink: 0; }\n.vsg-ref { flex-shrink: 0 !important; padding: 0 5px; border-radius: 3px; background: var(--vsg-active); color: var(--vsg-accent); font-weight: 600; max-width: 110px; }\n.vsg-gh-summary { padding: 1px 0 4px; }\n.vsg-gh-summary-row { display: flex; align-items: center; gap: 7px; height: 27px; padding: 0 12px 0 31px; cursor: pointer; font-size: 12.5px; color: var(--vsg-text); }\n.vsg-gh-summary-row:hover { background: var(--vsg-active); }\n.vsg-gh-summary-row .vsg-icon { color: var(--vsg-muted); }\n.vsg-chip { min-width: 20px; text-align: center; padding: 0 5px; height: 17px; line-height: 17px; border-radius: 8px; background: var(--vsg-hover); font-size: 10.5px; color: var(--vsg-muted); }\n.vsg-gh-files { display: flex; flex-direction: column; padding: 3px 0 2px; }\n.vsg-gh-file { display: flex; align-items: center; gap: 6px; border: none; background: transparent; text-align: left; padding: 3px 10px 3px 33px; color: var(--vsg-muted); font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n.vsg-gh-file:hover { background: var(--vsg-hover); color: var(--vsg-text); }\n.vsg-gh-file .vsg-icon { flex: none; }\n\n/* status bar + branch menu */\n.vsg-statusbar { display: flex; align-items: center; gap: 2px; height: 26px; flex: none; background: var(--vsg-primary); color: #fff; padding: 0 6px; font-size: 11.5px; position: relative; z-index: 20; user-select: none; }\n.vsg-status-item { display: inline-flex; align-items: center; gap: 4px; height: 22px; padding: 0 6px; border-radius: 4px; white-space: nowrap; max-width: 260px; overflow: hidden; text-overflow: ellipsis; }\n.vsg-status-branch { background: transparent; border: none; color: #fff; font-weight: 600; }\n.vsg-status-item:hover { background: rgba(255,255,255,.16); }\n.vsg-status-sync { border: none; background: transparent; color: #fff !important; font: inherit; cursor: pointer; }\n.vsg-status-sync:hover:not(:disabled) { background: rgba(255,255,255,.16); }\n.vsg-status-sync:focus-visible, .vsg-branch-action:focus-visible { outline: 1px solid #fff; outline-offset: -2px; }\n.vsg-status-sync:disabled { cursor: progress; opacity: .82; }\n.vsg-status-count { margin-left: 1px; font-variant-numeric: tabular-nums; opacity: .92; }\n.vsg-rotating { animation: vsg-spin .9s linear infinite; }\n.vsg-spinner-onblue { border-color: rgba(255,255,255,.35); border-top-color: #fff; }\n.vsg-status-muted { opacity: .92; font-size: 11px; }\n.vsg-branch-menu { position: absolute; left: 8px; bottom: 32px; width: 320px; max-width: calc(100vw - 30px); background: var(--vsg-raise); color: var(--vsg-text); border: 1px solid var(--vsg-border); border-radius: 8px; box-shadow: 0 12px 36px rgba(0,0,0,.4); overflow: hidden; z-index: 50; }\n.vsg-branch-menu-head { display: flex; align-items: center; justify-content: space-between; padding: 9px 11px; border-bottom: 1px solid var(--vsg-border); font-size: 12px; font-weight: 600; }\n.vsg-branch-actions { display: flex; gap: 4px; padding: 6px 7px; border-bottom: 1px solid var(--vsg-border); background: var(--vsg-side); }\n.vsg-branch-action { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 5px; height: 25px; border: 1px solid transparent; border-radius: 3px; background: transparent; color: var(--vsg-text); font: inherit; font-size: 11.5px; cursor: pointer; }\n.vsg-branch-action:hover:not(:disabled) { background: var(--vsg-hover); }\n.vsg-branch-action:disabled { opacity: .38; cursor: default; }\n.vsg-branch-action .vsg-icon { flex: none; }\n.vsg-branch-create { display: flex; gap: 6px; padding: 9px; border-bottom: 1px solid var(--vsg-border); background: var(--vsg-side); }\n.vsg-branch-create input { flex: 1; min-width: 0; height: 26px; border: 1px solid var(--vsg-border); background: var(--vsg-bg); border-radius: 4px; outline: none; padding: 0 7px; font-size: 12px; }\n.vsg-branch-create input:focus { border-color: var(--vsg-accent); }\n.vsg-branch-list { max-height: 300px; overflow-y: auto; padding: 5px; }\n.vsg-branch-option { display: flex; align-items: center; gap: 4px; width: 100%; height: 30px; padding: 0 8px; border: none; background: transparent; border-radius: 5px; text-align: left; font-size: 12.5px; }\n.vsg-branch-option:hover:not(:disabled) { background: var(--vsg-hover); opacity: 1; }\n.vsg-branch-option.current { opacity: 1; font-weight: 600; color: var(--vsg-accent); }\n.vsg-branch-check { width: 16px; display: inline-flex; justify-content: center; flex: none; }\n\n/* welcome */\n.vsg-welcome { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 36px 34px; overflow-y: auto; text-align: center; }\n.vsg-welcome-art { width: 108px; height: 108px; display: flex; align-items: center; justify-content: center; border-radius: 28px; background: linear-gradient(145deg, color-mix(in srgb, var(--vsg-accent) 22%, transparent), color-mix(in srgb, var(--vsg-purple) 12%, transparent)); color: var(--vsg-accent); margin-bottom: 18px; border: 1px solid color-mix(in srgb, var(--vsg-accent) 22%, transparent); }\n.vsg-welcome h2 { margin: 0 0 9px; font-size: 24px; font-weight: 650; letter-spacing: -.015em; }\n.vsg-welcome p { margin: 0; max-width: 590px; color: var(--vsg-muted); font-size: 13.5px; line-height: 1.75; }\n.vsg-welcome-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 22px; }\n.vsg-welcome-actions .vsg-btn { height: 32px; padding: 0 14px; }\n.vsg-welcome-cards { display: grid; grid-template-columns: repeat(4, minmax(115px, 1fr)); gap: 10px; margin-top: 28px; width: 100%; max-width: 690px; }\n.vsg-welcome-card { padding: 13px 12px; border: 1px solid var(--vsg-border); border-radius: 9px; background: var(--vsg-side); text-align: left; }\n.vsg-wc-num { font-size: 22px; font-weight: 650; line-height: 1.25; color: var(--vsg-text); }\n.vsg-wc-label { font-size: 12px; font-weight: 600; margin: 3px 0 2px; }\n\n/* editor chrome */\n.vsg-editor-tabs { display: flex; align-items: center; gap: 6px; height: 36px; flex: none; padding: 0 10px 0 0; background: var(--vsg-side); border-bottom: 1px solid var(--vsg-border); }\n.vsg-editor-tab { display: inline-flex; align-items: center; gap: 6px; height: 100%; padding: 0 13px; font-size: 12.5px; border-right: 1px solid var(--vsg-border); background: var(--vsg-editor); color: var(--vsg-text); max-width: 75%; position: relative; }\n.vsg-editor-tab.active { border-top: 2px solid var(--vsg-accent); padding-top: 1px; }\n.vsg-tab-badge { margin-left: 3px; font-size: 10.5px; padding: 1px 5px; border-radius: 4px; background: var(--vsg-hover); color: var(--vsg-muted); white-space: nowrap; }\n.vsg-editor-tabs > .vsg-iconbtn { margin-left: auto; }\n.vsg-editor-tabs .vsg-seg { margin-right: 3px; }\n.vsg-diff-toolbar { display: flex; align-items: center; gap: 7px; min-height: 34px; flex: none; padding: 4px 10px 4px 14px; border-bottom: 1px solid var(--vsg-border-soft); background: var(--vsg-editor); flex-wrap: nowrap; overflow: hidden; }\n.vsg-breadcrumb { display: flex; align-items: center; gap: 0; min-width: 60px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 12.5px; margin-right: auto; }\n.vsg-breadcrumb .vsg-muted { overflow: hidden; text-overflow: ellipsis; }\n.vsg-breadcrumb strong { font-weight: 500; white-space: nowrap; }\n.vsg-diffstat { display: inline-flex; gap: 6px; font-family: var(--vsg-mono); font-size: 11.5px; flex: none; }\n.vsg-stat-add { color: var(--vsg-green); }\n.vsg-stat-del { color: var(--vsg-red); }\n\n/* side-by-side diff */\n.vsg-diff-panes { display: flex; flex: none; height: 25px; background: var(--vsg-side); border-bottom: 1px solid var(--vsg-border); font-size: 11px; color: var(--vsg-muted); }\n.vsg-pane-label { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 10px; min-width: 0; white-space: nowrap; overflow: hidden; }\n.vsg-pane-label > span:first-child { overflow: hidden; text-overflow: ellipsis; }\n.vsg-pane-label .vsg-muted { font-size: 10.5px; flex: none; }\n.vsg-pane-old { flex: 0 0 calc(var(--vsg-old-ratio, 50%) + 4px); }\n.vsg-pane-new { flex: 1 1 0; border-left: 1px solid var(--vsg-border); }\n.vsg-pane-old { width: calc(var(--vsg-old-ratio, 50%)); }\n.vsg-diff-scroll { flex: 1; min-height: 0; min-width: 0; overflow: auto; background: var(--vsg-editor); }\n.vsg-diff-table { border-collapse: collapse; border-spacing: 0; width: 100%; table-layout: fixed; font-family: var(--vsg-mono); font-size: 12px; line-height: 19px; }\n.vsg-diff-table td { padding: 0; vertical-align: top; height: 19px; }\n.vsg-drow:hover td:not(.del):not(.add):not(.empty) { background: color-mix(in srgb, var(--vsg-text) 4%, transparent); }\n.vsg-ln { width: 50px; min-width: 50px; max-width: 50px; text-align: right; padding: 0 8px 0 4px !important; color: var(--vsg-muted); user-select: none; white-space: nowrap; font-size: 11px; opacity: .85; border-right: 1px solid var(--vsg-border-soft); }\n.vsg-sign { width: 22px; min-width: 22px; max-width: 22px; text-align: center; color: var(--vsg-muted); user-select: none; font-weight: 600; white-space: nowrap; overflow: hidden; }\n.vsg-code-cell { white-space: pre; overflow: hidden; text-overflow: ellipsis; padding: 0 10px 0 4px !important; tab-size: 4; }\n.vsg-split .vsg-code-cell:nth-child(3) { border-right: 1px solid var(--vsg-border); }\n.vsg-split .vsg-code-cell:nth-child(6), .vsg-split .vsg-sign:nth-child(5) { border-left: 0; }\n.vsg-split .vsg-ln:nth-child(4) { border-left: 1px solid var(--vsg-border); }\n.vsg-diff-table td.del { background: var(--vsg-del); }\n.vsg-split td.vsg-sign.del { background: var(--vsg-del-strong); color: #ff9b95; }\n.vsg-diff-table td.add { background: var(--vsg-add); }\n.vsg-split td.vsg-sign.add { background: var(--vsg-add-strong); color: #7ee787; }\n.vsg-diff-table td.empty { background: repeating-linear-gradient(135deg, transparent, transparent 4px, color-mix(in srgb, var(--vsg-text) 3%, transparent) 4px, color-mix(in srgb, var(--vsg-text) 3%, transparent) 8px); }\n.vsg-diff-table td.vsg-ln.del { color: #ffaaa4; opacity: 1; background: var(--vsg-del); }\n.vsg-diff-table td.vsg-ln.add { color: #8fe39a; opacity: 1; background: var(--vsg-add); }\n.vsg-inline .vsg-code-cell { border-left: 0; }\n\n/* history */\n.vsg-history-view { overflow: hidden; }\n.vsg-commit-detail { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 24px 36px; }\n.vsg-commit-card { border: 1px solid var(--vsg-border); border-radius: 10px; background: var(--vsg-side); padding: 18px 20px; margin-bottom: 20px; max-width: 1000px; }\n.vsg-commit-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }\n.vsg-commit-card h2 { margin: 0 0 8px; font-size: 18px; font-weight: 650; line-height: 1.4; word-break: break-word; }\n.vsg-commit-refs { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 12px; }\n.vsg-commit-author { display: flex; align-items: center; gap: 9px; margin: 10px 0 15px; font-size: 12.5px; }\n.vsg-avatar { width: 31px; height: 31px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; background: linear-gradient(135deg, var(--vsg-accent), var(--vsg-purple)); color: #fff; font-weight: 700; font-size: 13px; flex: none; }\n.vsg-commit-facts { display: grid; gap: 5px; border-top: 1px solid var(--vsg-border-soft); padding-top: 12px; font-size: 12px; }\n.vsg-commit-facts > div { display: flex; align-items: baseline; gap: 10px; min-width: 0; }\n.vsg-commit-facts .vsg-muted { width: 60px; flex: none; }\n.vsg-commit-facts code { word-break: break-all; background: transparent; padding: 0; font-size: 11.5px; }\n.vsg-changed-title { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 700; color: var(--vsg-muted); letter-spacing: .03em; text-transform: uppercase; margin: 18px 0 8px; }\n.vsg-changed-files { border: 1px solid var(--vsg-border); border-radius: 8px; overflow: hidden; background: var(--vsg-side); max-width: 1000px; }\n.vsg-changed-file { display: flex; align-items: center; gap: 8px; width: 100%; border: none; background: transparent; text-align: left; padding: 7px 10px; font-size: 12.5px; border-bottom: 1px solid var(--vsg-border-soft); color: var(--vsg-text); }\n.vsg-changed-file:last-child { border-bottom: none; }\n.vsg-changed-file:hover, .vsg-changed-file.active { background: var(--vsg-active); }\n.vsg-changed-path { flex: 1; min-width: 0; font-family: var(--vsg-mono); font-size: 12px; word-break: break-all; }\n.vsg-changed-file .vsg-icon { color: var(--vsg-muted); }\n.vsg-commit-stat { font-family: var(--vsg-mono); font-size: 11.5px; color: var(--vsg-muted); margin: 10px 0 0; overflow-x: auto; }\n.vsg-commit-message { white-space: pre-wrap; word-break: break-word; font-family: inherit; font-size: 12.5px; line-height: 1.65; border: 1px solid var(--vsg-border); border-radius: 8px; background: var(--vsg-side); margin: 0; padding: 12px 14px; max-width: 1000px; }\n\n/* github workspace */\n.vsg-github-view { overflow: hidden; }\n.vsg-github-scroll { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; }\n.vsg-github-local, .vsg-github-online { padding: 20px 24px 46px; max-width: 1160px; margin: 0 auto; }\n.vsg-gh-hero { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border: 1px solid var(--vsg-border); border-radius: 12px; background: linear-gradient(120deg, color-mix(in srgb, var(--vsg-accent) 8%, var(--vsg-side)), var(--vsg-side) 60%); margin-bottom: 14px; flex-wrap: wrap; }\n.vsg-gh-hero-icon { width: 52px; height: 52px; display: flex; align-items: center; justify-content: center; border-radius: 14px; background: color-mix(in srgb, var(--vsg-accent) 15%, transparent); color: var(--vsg-accent); flex: none; }\n.vsg-gh-hero h2 { font-size: 19px; margin: 0 0 4px; font-weight: 650; letter-spacing: -.01em; }\n.vsg-gh-hero h2 code { font-size: 18px; background: transparent; color: var(--vsg-accent); padding: 0; }\n.vsg-gh-hero p { margin: 0; color: var(--vsg-muted); font-size: 12.5px; line-height: 1.55; max-width: 600px; }\n.vsg-gh-hero-stats { display: flex; gap: 20px; flex: none; padding-left: 14px; }\n.vsg-gh-hero-stats > div { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 46px; }\n.vsg-gh-hero-stats strong { font-size: 22px; line-height: 1.2; font-weight: 650; }\n.vsg-gh-hero-stats span { font-size: 10.5px; color: var(--vsg-muted); white-space: nowrap; display: inline-flex; align-items: center; gap: 3px; }\n.vsg-gh-group { margin-top: 20px; }\n.vsg-gh-group-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }\n.vsg-gh-group-head h3 { margin: 0; font-size: 13px; font-weight: 650; }\n.vsg-gh-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 9px; }\n.vsg-gh-card { display: flex; align-items: center; gap: 10px; padding: 11px 12px; border: 1px solid var(--vsg-border); border-radius: 9px; background: var(--vsg-side); text-align: left; min-width: 0; transition: border-color .13s, background .13s, transform .13s; }\n.vsg-gh-card:hover { border-color: color-mix(in srgb, var(--vsg-accent) 60%, var(--vsg-border)); background: color-mix(in srgb, var(--vsg-accent) 5%, var(--vsg-side)); transform: translateY(-1px); }\n.vsg-gh-card.disabled { opacity: .72; }\n.vsg-gh-card-icon { width: 34px; height: 34px; border-radius: 8px; display: flex; align-items: center; justify-content: center; flex: none; }\n.vsg-gh-card-icon.vsg-tone-blue, .vsg-gh-kind-icon.vsg-tone-blue { color: var(--vsg-blue); background: color-mix(in srgb, var(--vsg-blue) 15%, transparent); }\n.vsg-gh-card-icon.vsg-tone-green, .vsg-gh-kind-icon.vsg-tone-green { color: var(--vsg-green); background: color-mix(in srgb, var(--vsg-green) 15%, transparent); }\n.vsg-gh-card-icon.vsg-tone-purple, .vsg-gh-kind-icon.vsg-tone-purple { color: var(--vsg-purple); background: color-mix(in srgb, var(--vsg-purple) 15%, transparent); }\n.vsg-gh-card-icon.vsg-tone-orange, .vsg-gh-kind-icon.vsg-tone-orange { color: var(--vsg-orange); background: color-mix(in srgb, var(--vsg-orange) 15%, transparent); }\n.vsg-gh-card-icon.vsg-tone-gray, .vsg-gh-kind-icon.vsg-tone-gray { color: var(--vsg-muted); background: var(--vsg-hover); }\n.vsg-gh-card-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }\n.vsg-gh-card-title { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; min-width: 0; }\n.vsg-gh-card-sub { font-size: 11.5px; color: var(--vsg-muted); }\n.vsg-gh-card-path { font-size: 10.5px; }\n.vsg-gh-card-arrow { color: var(--vsg-muted); opacity: .55; flex: none; }\n.vsg-gh-card:hover .vsg-gh-card-arrow { opacity: 1; color: var(--vsg-accent); }\n.vsg-gh-other { margin-top: 20px; font-size: 12px; color: var(--vsg-muted); }\n.vsg-gh-other summary { cursor: pointer; padding: 5px 0; user-select: none; }\n.vsg-gh-other-list { display: flex; flex-direction: column; gap: 2px; margin-top: 5px; }\n.vsg-gh-other-item { display: flex; align-items: center; gap: 7px; padding: 5px 8px; border: none; border-radius: 5px; background: transparent; text-align: left; color: var(--vsg-text); font-size: 11.5px; }\n.vsg-gh-other-item:hover { background: var(--vsg-hover); }\n\n/* github local file detail */\n.vsg-github-fileview { padding: 16px 24px 40px; max-width: 1160px; margin: 0 auto; }\n.vsg-local-nav { display: flex; align-items: center; margin-bottom: 12px; font-size: 12px; }\n.vsg-gh-file-head { display: flex; align-items: center; gap: 11px; padding-bottom: 15px; border-bottom: 1px solid var(--vsg-border); flex-wrap: wrap; }\n.vsg-gh-kind-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex: none; }\n.vsg-gh-file-title { font-size: 16px; font-weight: 650; line-height: 1.35; word-break: break-word; }\n.vsg-gh-file-head .vsg-muted { font-size: 11px; word-break: break-all; }\n.vsg-gh-detail { padding: 17px 0 5px; display: flex; flex-direction: column; gap: 14px; }\n.vsg-gh-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 24px; }\n.vsg-field-label { font-size: 10.5px; color: var(--vsg-muted); text-transform: uppercase; letter-spacing: .06em; font-weight: 600; margin-bottom: 5px; }\n.vsg-gh-span { grid-column: 1 / -1; }\n.vsg-flow { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; padding: 15px; border: 1px solid var(--vsg-border); border-radius: 9px; background: var(--vsg-side); }\n.vsg-flow-node { display: inline-flex; align-items: center; gap: 4px; height: 29px; padding: 0 10px; border: 1px solid var(--vsg-border); border-radius: 6px; background: var(--vsg-raise); font-size: 11.5px; font-weight: 600; }\n.vsg-flow-node.trigger { font-family: var(--vsg-mono); font-weight: 500; color: var(--vsg-blue); border-color: color-mix(in srgb, var(--vsg-blue) 35%, var(--vsg-border)); background: color-mix(in srgb, var(--vsg-blue) 8%, var(--vsg-raise)); }\n.vsg-flow-node.job { color: var(--vsg-accent); border-color: color-mix(in srgb, var(--vsg-accent) 32%, var(--vsg-border)); }\n.vsg-flow-arrow { color: var(--vsg-muted); font-size: 16px; padding: 0 1px; }\n.vsg-flow-job { display: inline-flex; align-items: center; gap: 4px; }\n.vsg-source-actions { display: flex; align-items: center; gap: 10px; margin: 14px 0 9px; flex-wrap: wrap; }\n.vsg-source-wrap { border: 1px solid var(--vsg-border); border-radius: 8px; background: var(--vsg-side); overflow: hidden; max-height: 480px; display: flex; flex-direction: column; }\n.vsg-source { margin: 0; padding: 8px 0 12px; overflow: auto; font-family: var(--vsg-mono); font-size: 12px; line-height: 1.6; flex: 1; min-height: 0; }\n.vsg-source-line { display: flex; min-width: max-content; }\n.vsg-source-line:hover { background: var(--vsg-hover); }\n.vsg-source-no { display: inline-block; width: 48px; text-align: right; padding-right: 12px; color: var(--vsg-muted); user-select: none; flex: none; opacity: .75; font-size: 11px; }\n.vsg-source-text { white-space: pre; padding-right: 18px; }\n\n/* github online */\n.vsg-online-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; margin-bottom: 12px; }\n.vsg-online-warnings { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }\n.vsg-online-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; align-items: start; }\n.vsg-online-card { border: 1px solid var(--vsg-border); border-radius: 10px; background: var(--vsg-side); overflow: hidden; }\n.vsg-online-card h3 { display: flex; align-items: center; gap: 6px; margin: 0; padding: 10px 13px; font-size: 12.5px; font-weight: 650; border-bottom: 1px solid var(--vsg-border-soft); }\n.vsg-online-card h3 .vsg-icon { color: var(--vsg-muted); }\n.vsg-online-row { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--vsg-border-soft); color: var(--vsg-text) !important; text-decoration: none !important; min-width: 0; }\n.vsg-online-row:last-child { border-bottom: none; }\n.vsg-online-row:hover { background: var(--vsg-active); }\n.vsg-online-title { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 500; min-width: 0; }\n.vsg-online-title > .vsg-badge { flex: none; }\n.vsg-online-row .vsg-small { margin-top: 2px; }\n.vsg-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; background: var(--vsg-muted); }\n.vsg-dot.vsg-tone-green { background: var(--vsg-green); box-shadow: 0 0 0 3px color-mix(in srgb, var(--vsg-green) 17%, transparent); }\n.vsg-dot.vsg-tone-red { background: var(--vsg-red); box-shadow: 0 0 0 3px color-mix(in srgb, var(--vsg-red) 17%, transparent); }\n.vsg-dot.vsg-tone-blue { background: var(--vsg-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--vsg-blue) 17%, transparent); }\n.vsg-dot.vsg-tone-orange { background: var(--vsg-orange); box-shadow: 0 0 0 3px color-mix(in srgb, var(--vsg-orange) 17%, transparent); }\n.vsg-pr-number, .vsg-issue-number { font-family: var(--vsg-mono); font-weight: 600; font-size: 11.5px; flex: none; min-width: 38px; }\n.vsg-pr-number { color: var(--vsg-green); }\n.vsg-issue-number { color: var(--vsg-purple); }\n.vsg-gh-error-msg { max-width: 520px; padding: 8px 12px; background: var(--vsg-hover); border-radius: 6px; font-family: var(--vsg-mono); font-size: 11.5px; color: var(--vsg-text); word-break: break-word; }\n\n/* transient toast */\n.vsg-toast { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); z-index: 80; display: flex; align-items: center; gap: 8px; max-width: min(540px, calc(100% - 32px)); padding: 8px 9px 8px 12px; border-radius: 8px; background: var(--vsg-raise); color: var(--vsg-text); border: 1px solid var(--vsg-border); box-shadow: 0 8px 28px rgba(0,0,0,.35); font-size: 12.5px; animation: vsg-toast-in .18s ease-out; }\n.vsg-toast-success .vsg-icon:first-child { color: var(--vsg-green); }\n.vsg-toast-error .vsg-icon:first-child, .vsg-toast-warn .vsg-icon:first-child { color: var(--vsg-red); }\n.vsg-toast-warn .vsg-icon:first-child { color: var(--vsg-orange); }\n@keyframes vsg-toast-in { from { opacity: 0; transform: translate(-50%, -5px); } to { opacity: 1; transform: translate(-50%, 0); } }\n\n/* commit identity prompt */\n.vsg-modal-backdrop { position: fixed; inset: 0; z-index: 120; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(0, 0, 0, .58); }\n.vsg-modal { width: min(448px, 100%); max-height: calc(100% - 16px); overflow-y: auto; border: 1px solid var(--vsg-border); border-radius: 10px; background: var(--vsg-side); color: var(--vsg-text); box-shadow: 0 18px 48px rgba(0, 0, 0, .48), 0 1px 0 rgba(255, 255, 255, .04) inset; padding: 20px 22px 18px; outline: none; }\n.vsg-modal-head { display: flex; align-items: center; gap: 11px; margin-bottom: 12px; }\n.vsg-modal-icon { width: 38px; height: 38px; flex: none; display: flex; align-items: center; justify-content: center; border-radius: 9px; color: #79c8ff; background: color-mix(in srgb, var(--vsg-blue) 17%, transparent); border: 1px solid color-mix(in srgb, var(--vsg-blue) 28%, transparent); }\n.vsg-modal-heading { flex: 1; min-width: 0; }\n.vsg-modal-title { font-size: 16px; font-weight: 650; line-height: 1.3; letter-spacing: -.01em; color: var(--vsg-text); }\n.vsg-modal-sub { margin-top: 2px; font-size: 11.5px; color: var(--vsg-muted); }\n.vsg-modal-close { flex: none; align-self: flex-start; width: 26px; height: 26px; margin: -2px -4px 0 0; }\n.vsg-modal-text { margin: 0 0 11px; font-size: 12.5px; line-height: 1.65; color: var(--vsg-text); }\n.vsg-identity-note { margin: 0 0 16px; padding: 8px 10px; border-left: 2px solid var(--vsg-blue); border-radius: 0 5px 5px 0; background: color-mix(in srgb, var(--vsg-blue) 8%, transparent); color: var(--vsg-text); font-size: 12px; line-height: 1.55; }\n.vsg-identity-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }\n.vsg-identity-label { font-size: 12px; font-weight: 600; color: var(--vsg-text); }\n.vsg-required { color: #ff9a94; font-weight: 700; }\n.vsg-identity-input { width: 100%; height: 32px; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--vsg-text) 45%, transparent); border-radius: 4px; background: color-mix(in srgb, var(--vsg-bg) 82%, var(--vsg-raise)); color: var(--vsg-text); caret-color: var(--vsg-text); transition: border-color .12s, box-shadow .12s; }\n.vsg-identity-input::placeholder { color: var(--vsg-muted); opacity: 1; }\n.vsg-identity-input:hover:not(:disabled) { border-color: color-mix(in srgb, var(--vsg-text) 65%, transparent); }\n.vsg-identity-input:focus { outline: 1px solid var(--vsg-blue); outline-offset: 1px; border-color: var(--vsg-blue); box-shadow: 0 0 0 1px var(--vsg-blue); }\n.vsg-identity-input[aria-invalid=\"true\"] { border-color: #ff8b82; }\n.vsg-identity-input[aria-invalid=\"true\"]:focus { outline-color: #ff8b82; border-color: #ff8b82; box-shadow: 0 0 0 1px #ff8b82; }\n.vsg-identity-input:disabled { opacity: .65; cursor: default; }\n.vsg-identity-check { display: flex; align-items: flex-start; gap: 8px; margin-top: 2px; color: var(--vsg-text); font-size: 12px; line-height: 1.5; cursor: pointer; user-select: none; }\n.vsg-identity-check input { flex: none; width: 15px; height: 15px; margin: 2px 0 0; accent-color: var(--vsg-primary); cursor: pointer; }\n.vsg-identity-check input:focus-visible { outline: 1px solid var(--vsg-blue); outline-offset: 2px; }\n.vsg-identity-check input:disabled { cursor: default; }\n.vsg-identity-hint { margin: 6px 0 0 23px; color: var(--vsg-muted); font-size: 11.5px; line-height: 1.55; }\n.vsg-identity-error { display: flex; align-items: flex-start; gap: 7px; margin-top: 12px; padding: 8px 10px; border: 1px solid rgba(248, 81, 73, .42); border-radius: 5px; background: rgba(248, 81, 73, .12); color: #ffb3ad; font-size: 12px; line-height: 1.5; }\n.vsg-identity-error .vsg-icon { flex: none; margin-top: 1px; color: #ff9a94; }\n.vsg-modal-footer { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 18px; }\n.vsg-modal-footer .vsg-btn { height: 30px; padding: 0 14px; border-radius: 4px; }\n.vsg-modal-footer .vsg-btn .vsg-spinner-sm { margin-right: 1px; }\n\n@media (max-width: 820px) {\n  .vsg-sidebar { width: 255px !important; }\n  .vsg-welcome-cards { grid-template-columns: repeat(2, minmax(115px, 1fr)); }\n  .vsg-gh-hero-stats { padding-left: 0; }\n  .vsg-status-muted { display: none; }\n  .vsg-diff-toolbar { flex-wrap: wrap; }\n  .vsg-github-local, .vsg-github-online, .vsg-github-fileview { padding-left: 14px; padding-right: 14px; }\n  .vsg-gh-detail-grid { grid-template-columns: 1fr; }\n  .vsg-modal-backdrop { padding: 12px; }\n  .vsg-modal { padding: 17px 16px 15px; }\n}\n"
    /* <style:end> */

    /* ------------------------------------------------------------- icons */
    const ICONS = {
      repo: ['M4 3h13a2 2 0 0 1 2 2v14l-3-2-3 2-3-2-3 2-3-2V5a2 2 0 0 1 2-2Z', 'M8 7h7M8 11h7'],
      source: ['M6 3v12', 'M18 9v6', 'M6 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 24a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M6 10c0 4 12 2 12 6'],
      history: ['M12 8v5l3 2', 'M3.5 12a8.5 8.5 0 1 0 2.5-6', 'M3 4v5h5'],
      github: ['M9 19c-4 1.5-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.4 0C6.3 1.6 5.2 1.9 5.2 1.9a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 3.8 8.3c0 4.6 2.7 5.7 5.5 6-.7.7-.7 1.4-.6 2V22'],
      chevron: ['M6 9l6 6 6-6'], chevronRight: ['M9 6l6 6-6 6'],
      plus: ['M12 5v14M5 12h14'], close: ['M6 6l12 12M18 6L6 18'], check: ['M4 12l5 5L20 6'],
      undo: ['M9 14l-5-5 5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'], trash: ['M3 6h18', 'M8 6V4h8v2M6 6l1 14h10l1-14', 'M10 10v7M14 10v7'],
      refresh: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v5h-5'], copy: ['M9 9h11v11H9z', 'M5 15V4h11'], external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v6H4V6h6'],
      folder: ['M3 6h6l2 2h10v11H3z'], file: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'], code: ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M14 4l-4 16'],
      play: ['M5 3l14 9-14 9z'], pull: ['M6 9v12', 'M6 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', 'M18 15V9a4 4 0 0 0-4-4h-3', 'M14 8l-3-3 3-3'],
      issue: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 8v5', 'M12 16h.01'], star: ['M12 2l3 6.5 7 .9-5 4.9 1.2 7-6.2-3.5L5.8 21.3 7 14.3 2 9.4l7-.9z'],
      fork: ['M6 3v12', 'M6 6a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 24a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M18 9v3a5 5 0 0 1-5 5h-2', 'M6 10c0 4 12 2 12 6'],
      workflow: ['M4 4h6v6H4z', 'M14 14h6v6h-6z', 'M10 7h3a3 3 0 0 1 3 3v4'],
      tag: ['M3 11V3h8l10 10-8 8L3 11Z', 'M7 7h.01'], shield: ['M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z', 'M8 12l3 3 5-6'],
      sparkle: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'], cloudOff: ['M3 3l18 18', 'M8 8h9a4 4 0 0 1 3 6.5'], warn: ['M12 3l10 18H2z', 'M12 9v5M12 17h.01'],
      info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M12 11v6M12 7h.01'], terminal: ['M4 5h16v14H4z', 'M8 9l3 3-3 3M13 15h4'],
      sync: ['M20 11a8 8 0 0 0-14.9-3.9L3 9', 'M3 4v5h5', 'M4 13a8 8 0 0 0 14.9 3.9L21 15', 'M21 20v-5h-5'],
      cloudUp: ['M7 18a4.5 4.5 0 0 1-.5-8.97A5.5 5.5 0 0 1 17.2 9.1 3.8 3.8 0 0 1 18.5 18', 'M12 19V11', 'M8.8 14.2L12 11l3.2 3.2'],
      cloudDown: ['M7 18a4.5 4.5 0 0 1-.5-8.97A5.5 5.5 0 0 1 17.2 9.1 3.8 3.8 0 0 1 18.5 18', 'M12 11v8', 'M8.8 15.8L12 19l3.2-3.2'],
      arrowUp: ['M12 19V5', 'M6 11l6-6 6 6'], arrowDown: ['M12 5v14', 'M6 13l6 6 6-6'],
      account: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21a8 8 0 0 1 16 0'],
    }
    ICONS.more = ['M5 12h.01M12 12h.01M19 12h.01']
    function Icon({ name, size = 16, className = '' }) {
      const paths = ICONS[name] || ICONS.file
      return h('svg', { className: `vsg-icon ${className}`, width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
        paths.map((d, i) => h('path', { key: i, d })))
    }

    /* --------------------------------------------------------------- rpc */
    async function rpc(action, payload = {}) {
      let response
      try {
        response = await fetch('/rq-feng-git-workbench/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) })
      } catch (error) {
        throw new Error('无法连接本地插件服务，请确认 DeepSeek Harness 正在运行')
      }
      let data
      try { data = await response.json() } catch { throw new Error(`插件服务返回了无法解析的响应（HTTP ${response.status}）`) }
      if (!data || typeof data !== 'object') throw new Error('插件服务返回了空响应')
      return data
    }
    const messageOf = (error) => String(error?.message || error || '未知错误')

    /* ------------------------------------------------------------ routing */
    function navigate(route) {
      currentRoute = route && route.view ? route : { view: 'changes' }
      window.dispatchEvent(new CustomEvent(ROUTE_EVENT, { detail: currentRoute }))
    }
    function useRoute() {
      const [route, setRoute] = useState(currentRoute)
      useEffect(() => {
        const onChange = () => setRoute(currentRoute)
        window.addEventListener(ROUTE_EVENT, onChange)
        // Pick up a navigation triggered before this panel finished mounting.
        setRoute(currentRoute)
        return () => window.removeEventListener(ROUTE_EVENT, onChange)
      }, [])
      return route
    }

    /* --------------------------------------------------------- shared UI */
    function Spinner({ label = '加载中…' }) {
      return h('div', { className: 'vsg-loading' }, h('span', { className: 'vsg-spinner' }), h('span', null, label))
    }
    function EmptyState({ icon = 'source', title, children, action }) {
      return h('div', { className: 'vsg-empty' },
        h('div', { className: 'vsg-empty-icon' }, h(Icon, { name: icon, size: 38 })),
        h('div', { className: 'vsg-empty-title' }, title),
        children ? h('div', { className: 'vsg-empty-desc' }, children) : null,
        action || null)
    }
    function Badge({ children, tone = 'gray', title }) {
      return h('span', { className: `vsg-badge vsg-tone-${tone}`, title }, children)
    }
    function CopyButton({ value, label = '复制' }) {
      const [done, setDone] = useState(false)
      return h('button', { className: 'vsg-btn vsg-btn-ghost vsg-btn-sm', title: label, onClick: async (e) => {
        e.stopPropagation()
        try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1400) } catch { /* clipboard may be blocked */ }
      } }, h(Icon, { name: done ? 'check' : 'copy', size: 13 }), done ? '已复制' : label)
    }
    function fileBadge(entry) {
      if (entry.code === '?') return { glyph: 'U', tone: 'green', label: '未跟踪 U' }
      if (entry.code === 'U') return { glyph: '!', tone: 'red', label: '冲突 !' }
      if (entry.code === 'A') return { glyph: 'A', tone: 'green', label: '新增 A' }
      if (entry.code === 'D') return { glyph: 'D', tone: 'red', label: '删除 D' }
      if (entry.code === 'M') return { glyph: 'M', tone: 'orange', label: '已修改 M' }
      if (entry.code === 'R') return { glyph: 'R', tone: 'blue', label: '已重命名 R' }
      return { glyph: entry.code, tone: 'gray', label: entry.label || entry.code }
    }

    function IdentityDialog({ name, email, save, error, errorField, submitting, amend, nameRef, onName, onEmail, onSave, onSubmit, onCancel }) {
      const describedBy = error ? 'vsg-identity-desc vsg-identity-error' : 'vsg-identity-desc'
      const dialogRef = useRef(null)
      const trapFocus = (e) => {
        if (e.key !== 'Tab') return
        const focusable = [...(dialogRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled])') || [])]
        if (!focusable.length) return
        const first = focusable[0], last = focusable[focusable.length - 1]
        if (e.shiftKey && (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
      return h('div', { className: 'vsg-modal-backdrop', onMouseDown: (e) => { if (e.target === e.currentTarget && !submitting) onCancel() } },
        h('form', { className: 'vsg-modal vsg-identity-dialog', ref: dialogRef, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'vsg-identity-title', 'aria-describedby': describedBy, noValidate: true, onSubmit, onKeyDown: trapFocus },
          h('div', { className: 'vsg-modal-head' },
            h('div', { className: 'vsg-modal-icon' }, h(Icon, { name: 'account', size: 21 })),
            h('div', { className: 'vsg-modal-heading' }, h('div', { id: 'vsg-identity-title', className: 'vsg-modal-title' }, '需要 Git 提交身份'), h('div', { className: 'vsg-modal-sub' }, '填写后将继续本次提交')),
            h('button', { type: 'button', className: 'vsg-iconbtn vsg-modal-close', title: '取消', 'aria-label': '取消填写提交身份', disabled: submitting, onClick: onCancel }, h(Icon, { name: 'close', size: 14 }))),
          h('p', { id: 'vsg-identity-desc', className: 'vsg-modal-text' }, 'Git 无法从本机配置确定提交者姓名或邮箱，尚未创建提交。请填写要显示在提交记录中的身份；插件不会猜测或冒用其他身份。'),
          h('div', { className: 'vsg-identity-note' }, amend ? '正在修订上一次提交：原作者保留，这里的身份仅作为本次提交者。' : '普通提交会把这里的身份同时记为作者和提交者。'),
          h('label', { className: 'vsg-identity-field', htmlFor: 'vsg-identity-name' },
            h('span', { className: 'vsg-identity-label' }, '提交者姓名 ', h('span', { className: 'vsg-required', 'aria-hidden': 'true' }, '*')),
            h('input', { id: 'vsg-identity-name', ref: nameRef, className: 'vsg-identity-input', value: name, placeholder: '例如：Your Name', autoComplete: 'name', spellCheck: false, disabled: submitting, required: true, 'aria-invalid': errorField === 'name' ? 'true' : undefined, 'aria-describedby': errorField === 'name' ? 'vsg-identity-error' : undefined, onChange: (e) => onName(e.target.value) })),
          h('label', { className: 'vsg-identity-field', htmlFor: 'vsg-identity-email' },
            h('span', { className: 'vsg-identity-label' }, '提交者邮箱 ', h('span', { className: 'vsg-required', 'aria-hidden': 'true' }, '*')),
            h('input', { id: 'vsg-identity-email', className: 'vsg-identity-input', type: 'text', inputMode: 'email', value: email, placeholder: '例如：name@example.com', autoComplete: 'email', spellCheck: false, disabled: submitting, required: true, 'aria-invalid': errorField === 'email' ? 'true' : undefined, 'aria-describedby': errorField === 'email' ? 'vsg-identity-error' : undefined, onChange: (e) => onEmail(e.target.value) })),
          h('label', { className: 'vsg-identity-check' },
            h('input', { type: 'checkbox', checked: save, disabled: submitting, onChange: (e) => onSave(e.target.checked) }),
            h('span', null, '同时保存到当前仓库的本地 Git 配置（.git/config）')),
          h('div', { className: 'vsg-identity-hint' }, '默认仅用于本次提交；勾选后只写入当前仓库的 .git/config，不修改全局配置。姓名和邮箱会写入 Git 提交元数据，并在推送时发送到远程仓库。'),
          error ? h('div', { id: 'vsg-identity-error', className: 'vsg-identity-error', role: 'alert' }, h(Icon, { name: 'warn', size: 14 }), h('span', null, error)) : null,
          h('div', { className: 'vsg-modal-footer' },
            h('button', { type: 'button', className: 'vsg-btn', disabled: submitting, onClick: onCancel }, '取消'),
            h('button', { type: 'submit', className: 'vsg-btn vsg-btn-primary', disabled: submitting },
              submitting ? h('span', { className: 'vsg-spinner vsg-spinner-sm', 'aria-hidden': 'true' }) : null,
              submitting ? '正在提交…' : '使用此身份继续'))))
    }

    const STATUS_META = {
      queued: ['排队中', 'gray'], in_progress: ['运行中', 'blue'], waiting: ['等待中', 'orange'], requested: ['等待批准', 'orange'], pending: ['等待中', 'orange'],
      completed: ['已完成', 'gray'], success: ['成功', 'green'], failure: ['失败', 'red'], cancelled: ['已取消', 'gray'], skipped: ['已跳过', 'gray'], timed_out: ['超时', 'red'], action_required: ['需要处理', 'orange'], neutral: ['中立', 'gray'],
    }
    const triggerLabel = (value) => ({ push: 'push', pull_request: 'pull_request', pull_request_target: 'pull_request_target', workflow_dispatch: '手动触发', schedule: '定时', workflow_call: '可复用调用', workflow_run: '工作流结束后', release: '发布', issues: 'Issues', issue_comment: 'Issue 评论', merge_group: '合并队列', repository_dispatch: '仓库事件' }[value] || value)
    const timeAgo = (iso) => {
      const t = new Date(iso).getTime()
      if (!Number.isFinite(t)) return ''
      const s = Math.max(0, (Date.now() - t) / 1000)
      if (s < 60) return '刚刚'
      if (s < 3600) return `${Math.floor(s / 60)} 分钟前`
      if (s < 86400) return `${Math.floor(s / 3600)} 小时前`
      if (s < 86400 * 30) return `${Math.floor(s / 86400)} 天前`
      return new Date(t).toLocaleDateString()
    }

    /* ------------------------------------------------------------ sidebar */
    function Section({ id, title, count, tone, open, onToggle, children, action }) {
      return h('div', { className: 'vsg-section' },
        h('div', { className: 'vsg-section-head', onClick: onToggle, role: 'button', tabIndex: 0, onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') onToggle() } },
          h('span', { className: `vsg-chevron ${open ? 'open' : ''}` }, h(Icon, { name: 'chevron', size: 14 })),
          h('span', { className: 'vsg-section-title' }, title),
          typeof count === 'number' ? h('span', { className: `vsg-count vsg-tone-${tone || 'gray'}` }, count) : null,
          h('span', { className: 'vsg-grow' }),
          action || null),
        open ? h('div', { className: 'vsg-section-body' }, children) : null)
    }

    function SCMView({ cwd, active, state, loading, error, route, refresh, mutate, setNotice, onOpenPanel }) {
      const [message, setMessage] = useState('')
      const [amend, setAmend] = useState(false)
      const [commitMenuOpen, setCommitMenuOpen] = useState(false)
      const commitToolsRef = useRef(null)
      const amendDraftRef = useRef('')
      const [identityPrompt, setIdentityPrompt] = useState(null)
      const [identityName, setIdentityName] = useState('')
      const [identityEmail, setIdentityEmail] = useState('')
      const [identitySave, setIdentitySave] = useState(false)
      const [identityError, setIdentityError] = useState('')
      const [identityErrorField, setIdentityErrorField] = useState('')
      const identityNameRef = useRef(null)
      const [filter, setFilter] = useState('')
      const [busy, setBusy] = useState('')
      const [openSections, setOpenSections] = useState({ staged: true, changes: true, untracked: true, conflicts: true, history: true, github: true })
      const toggle = (id) => setOpenSections(s => ({ ...s, [id]: !s[id] }))
      const repo = state?.ok ? state : null
      const status = repo?.status
      const totalChanges = status ? status.staged.length + status.unstaged.length + status.untracked.length + status.conflicted.length : 0
      const primaryRemote = repo?.remotes?.find(r => r.name === 'origin') || repo?.remotes?.[0] || null
      const canCommitPush = Boolean(status?.staged.length && primaryRemote && !repo?.branch?.detached && !amend)
      const match = (entry) => !filter.trim() || entry.path.toLowerCase().includes(filter.trim().toLowerCase())
      const act = async (label, action, payload, okMessage) => {
        setBusy(label)
        try {
          const r = await mutate(action, payload, okMessage)
          return r
        } finally { setBusy('') }
      }
      const stage = (e, paths) => { e?.stopPropagation(); return act('stage', 'stage', { paths }, '已暂存') }
      const unstage = (e, paths) => { e?.stopPropagation(); return act('unstage', 'unstage', { paths }, '已取消暂存') }
      const discard = (e, item) => {
        e?.stopPropagation()
        if (!window.confirm(`确定要放弃对 ${item.path} 的未暂存更改吗？\n\n此操作无法从界面撤销，文件会恢复为暂存区版本。`)) return
        act('discard', 'discard', { paths: [item.path] }, '已放弃更改')
      }
      const commit = async (andPush = false, identity = null) => {
        setCommitMenuOpen(false)
        if (busy !== '') return
        if (!message.trim()) { setNotice({ type: 'warn', text: '请输入提交消息' }); return }
        if (!identity) {
          setBusy('identity')
          let pre
          try { pre = await rpc('identity', { cwd }) }
          catch (e) { setNotice({ type: 'error', text: messageOf(e) }); return }
          finally { setBusy('') }
          if (!pre.ok) { setNotice({ type: 'error', text: pre.error || '无法检查 Git 提交身份' }); return }
          if (!pre.ready) { setIdentityError(''); setIdentityErrorField(''); setIdentityPrompt({ andPush }); return }
        }
        const branch = repo?.branch || {}
        const isPublish = andPush && !branch.upstream
        const destination = branch.upstream || `${primaryRemote ? primaryRemote.name + '/' : ''}${branch.name || ''}`
        if (identity) { setIdentityPrompt(null); setIdentityError(''); setIdentityErrorField('') }
        if (andPush) {
          const question = isPublish
            ? `将提交当前暂存内容，并把分支 ${branch.name} 发布到 ${destination}。\n\n这会向远程仓库写入新分支。继续吗？`
            : `将提交当前暂存内容并推送到 ${destination}。\n\n若远程分支已有新提交，普通推送可能被拒绝；此操作不会强制推送。继续吗？`
          if (!window.confirm(question)) return
        }
        const payload = { message, amend: andPush ? false : amend }
        if (identity) payload.identity = { name: identity.name, email: identity.email, save: identity.save === true }
        const r = await act(andPush ? 'commitPush' : 'commit', andPush ? 'commitAndPush' : 'commit', payload, andPush ? `已提交并推送到 ${destination}` : '已提交')
        if (r?.code === 'IDENTITY_REQUIRED') { setIdentityError(''); setIdentityErrorField(''); setIdentityPrompt({ andPush }); return }
        if (r?.code === 'IDENTITY_INVALID') { setIdentityPrompt({ andPush }); setIdentityError(r.error || '请检查提交身份信息'); setIdentityErrorField(r.field || ''); return }
        // A combined commit+push may have created the commit even when the network push failed.
        // Clear the draft in that case too, because the message is now part of local history.
        if (r?.ok || r?.committed) {
          setMessage(''); setAmend(false); amendDraftRef.current = ''
          setIdentityPrompt(null); setIdentityError(''); setIdentityErrorField(''); setIdentityName(''); setIdentityEmail(''); setIdentitySave(false)
        } else if (identity) { setIdentityPrompt(null); setIdentityError(''); setIdentityErrorField('') }
      }
      const cancelIdentity = () => {
        if (busy !== '') return
        setIdentityPrompt(null); setIdentityError(''); setIdentityErrorField(''); setIdentityName(''); setIdentityEmail(''); setIdentitySave(false)
      }
      const submitIdentity = (e) => {
        e?.preventDefault()
        if (!identityPrompt || busy !== '') return
        commit(identityPrompt.andPush, { name: identityName, email: identityEmail, save: identitySave })
      }
      useEffect(() => {
        if (!identityPrompt) return
        const focusTimer = window.setTimeout(() => { identityNameRef.current?.focus() }, 0)
        return () => window.clearTimeout(focusTimer)
      }, [identityPrompt])
      useEffect(() => {
        if (!identityPrompt) return
        const onEscape = (e) => { if (e.key === 'Escape' && busy === '') cancelIdentity() }
        document.addEventListener('keydown', onEscape)
        return () => document.removeEventListener('keydown', onEscape)
      }, [identityPrompt, busy])
      useEffect(() => {
        if (!commitMenuOpen) return
        const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !commitToolsRef.current?.contains(e.target)) setCommitMenuOpen(false) }
        document.addEventListener('mousedown', close)
        document.addEventListener('keydown', close)
        return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
      }, [commitMenuOpen])
      const toggleAmend = () => {
        if (amend) { setAmend(false); setMessage(amendDraftRef.current) }
        else {
          amendDraftRef.current = message
          setAmend(true)
          if (repo?.commits?.[0] && !message) setMessage(repo.commits[0].subject)
        }
        setCommitMenuOpen(false)
      }
      // Navigate first and never let optional host layout helpers block the UI.
      const open = (next) => { navigate(next); try { onOpenPanel?.() } catch { /* host without selectPanel */ } }

      if (!cwd) return h('div', { className: 'vsg-scm' }, h('div', { className: 'vsg-scm-header' }, h('span', { className: 'vsg-scm-title' }, '源代码管理')), h(EmptyState, { icon: 'source', title: '没有打开的工作区' }, '请先打开一个工作区会话。'))
      if (loading && !state) return h('div', { className: 'vsg-scm' }, h('div', { className: 'vsg-scm-header' }, h('span', { className: 'vsg-scm-title' }, '源代码管理')), h(Spinner, { label: '正在读取 Git 状态…' }))
      if (error && !state) return h('div', { className: 'vsg-scm' }, h('div', { className: 'vsg-scm-header' }, h('span', { className: 'vsg-scm-title' }, '源代码管理'), h('button', { className: 'vsg-iconbtn', title: '刷新', onClick: () => refresh() }, h(Icon, { name: 'refresh' }))), h('div', { className: 'vsg-notice vsg-notice-error' }, h(Icon, { name: 'warn', size: 14 }), h('span', null, messageOf(error))))
      if (state && !state.ok) {
        return h('div', { className: 'vsg-scm' },
          h('div', { className: 'vsg-scm-header' }, h('span', { className: 'vsg-scm-title' }, '源代码管理'), h('button', { className: 'vsg-iconbtn', title: '刷新', onClick: () => refresh() }, h(Icon, { name: 'refresh' }))),
          h(EmptyState, { icon: 'folder', title: state.code === 'NOT_REPO' ? '当前工作区不是 Git 仓库' : '无法打开工作区', action: h('button', { className: 'vsg-btn vsg-btn-primary', onClick: () => refresh() }, '重新检测') },
            h('span', null, cwd), h('br'), h('span', { className: 'vsg-muted' }, state.code === 'NOT_REPO' ? '可在此目录执行 git init，或切换到 Git 仓库的工作区。' : state.error)))
      }
      const row = (item, kind) => {
        const b = fileBadge(item)
        const selected = route.path === item.path && (route.view === 'changes' ? route.kind === kind : route.kind === 'commit')
        return h('div', { key: `${kind}:${item.path}`, className: `vsg-file-row ${selected ? 'active' : ''}`, role: 'button', tabIndex: 0, title: `${item.path}${item.origPath ? ` ← ${item.origPath}` : ''}`,
          onClick: () => open({ view: 'changes', kind, path: item.path }),
          onKeyDown: (e) => { if (e.key === 'Enter') open({ view: 'changes', kind, path: item.path }) } },
          h(Icon, { name: 'file', size: 14, className: `vsg-file-icon vsg-tone-${b.tone}` }),
          h('span', { className: 'vsg-file-name' }, item.origPath ? h('span', { className: 'vsg-orig' }, item.origPath.split('/').pop(), ' → ') : null, item.path.split('/').slice(-1)[0], h('span', { className: 'vsg-file-dir' }, item.path.includes('/') ? item.path.slice(0, item.path.lastIndexOf('/')) : '')),
          h('span', { className: 'vsg-row-actions' },
            kind === 'staged' ? h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '取消暂存', disabled: busy !== '', onClick: (e) => unstage(e, [item.path]) }, h(Icon, { name: 'undo', size: 14 })) : null,
            kind === 'untracked' || kind === 'unstaged' ? h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '放弃更改', disabled: busy !== '' || item.code === 'U', onClick: (e) => discard(e, item) }, h(Icon, { name: 'trash', size: 14 })) : null,
            kind === 'untracked' || kind === 'unstaged' ? h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '暂存更改', disabled: busy !== '', onClick: (e) => stage(e, [item.path]) }, h(Icon, { name: 'plus', size: 15 })) : null),
          h('span', { className: `vsg-code vsg-tone-${b.tone}`, title: b.label }, b.glyph))
      }
      const commits = repo.commits.slice(0, 14)
      const gh = repo.github
      return h('div', { className: 'vsg-scm' },
        h('div', { className: 'vsg-scm-header' },
          h('span', { className: 'vsg-scm-title' }, '源代码管理'),
          h('div', { className: 'vsg-scm-tools' },
            h('button', { className: 'vsg-iconbtn', title: '刷新状态', disabled: busy !== '', onClick: () => refresh() }, h(Icon, { name: 'refresh', size: 15 })),
            h('button', { className: 'vsg-iconbtn', title: '打开源代码管理编辑器', onClick: onOpenPanel }, h(Icon, { name: 'external', size: 15 })))),
        h('div', { className: 'vsg-scm-repo' },
          h(Icon, { name: 'repo', size: 15 }),
          h('div', { className: 'vsg-scm-repoinfo' }, h('div', { className: 'vsg-scm-reponame', title: repo.root }, repo.name), h('div', { className: 'vsg-muted vsg-ellipsis', title: repo.branch?.upstream || repo.root }, repo.branch?.upstream || '本地仓库')),
          h('span', { className: 'vsg-branch-pill', title: `当前分支 ${repo.branch?.name || ''}` }, h('span', { className: 'vsg-branch-glyph' }, '⑂'), repo.branch?.detached ? '分离 HEAD' : repo.branch?.name)),
        h('div', { className: 'vsg-commit-box' },
          amend ? h('div', { className: 'vsg-amend-banner', role: 'status' }, h(Icon, { name: 'history', size: 13 }), h('span', { className: 'vsg-grow' }, '正在修订上次提交', repo.commits[0] ? h('code', null, repo.commits[0].short) : null), h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '取消修订', 'aria-label': '取消修订', onClick: toggleAmend }, h(Icon, { name: 'close', size: 12 }))) : null,
          h('textarea', { className: 'vsg-commit-input', rows: 2, value: message, placeholder: amend ? '修订提交消息（Ctrl+Enter 确认）' : `消息（按 Ctrl+Enter 提交到“${repo.branch?.name || 'HEAD'}”）`, 'aria-label': '提交消息', onChange: (e) => setMessage(e.target.value), onKeyDown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (busy === '') commit() } } }),
          h('div', { className: 'vsg-commit-actions', ref: commitToolsRef },
            h('button', { className: 'vsg-iconbtn vsg-commit-more', title: '更多提交操作', 'aria-label': '更多提交操作', 'aria-haspopup': 'menu', 'aria-expanded': commitMenuOpen, onClick: () => setCommitMenuOpen(v => !v) }, h(Icon, { name: 'more', size: 16 })),
            amend ? h('span', { className: 'vsg-amend-chip', title: '将使用 git commit --amend' }, 'Amend') : null,
            h('span', { className: 'vsg-grow' }),
            status?.staged.length && !amend ? h('span', { className: 'vsg-commit-hint', title: '已暂存的更改' }, `${status.staged.length} 个已暂存` ) : null,
            h('button', { className: 'vsg-commit-btn', disabled: busy !== '' || (!amend && !status?.staged.length), title: !amend && !status?.staged.length ? '请先暂存要提交的更改' : amend ? '修订上次提交 (Ctrl+Enter)' : `提交 (Ctrl+Enter)`, 'aria-label': amend ? '修订上次提交' : '提交', onClick: () => commit(false) }, busy === 'commit' || busy === 'commitPush' ? h('span', { className: 'vsg-spinner vsg-spinner-sm' }) : h(Icon, { name: 'check', size: 16 })),
            commitMenuOpen ? h('div', { className: 'vsg-menu vsg-commit-menu', role: 'menu', 'aria-label': '提交操作' },
              h('button', { className: 'vsg-menu-item', role: 'menuitem', disabled: busy !== '' || (!amend && !status?.staged.length), onClick: () => commit(false) }, h(Icon, { name: 'check', size: 15 }), h('span', { className: 'vsg-grow' }, amend ? '修订上次提交' : '提交已暂存的更改'), h('span', { className: 'vsg-menu-key' }, amend ? 'Amend' : 'Ctrl+Enter')),
              h('button', { className: 'vsg-menu-item', role: 'menuitem', disabled: busy !== '' || !canCommitPush, title: !primaryRemote ? '未配置远程仓库' : amend ? '请先退出 Amend 模式' : !status?.staged.length ? '请先暂存要提交的更改' : `提交并推送到 ${repo?.branch?.upstream || (primaryRemote ? primaryRemote.name + '/' + (repo?.branch?.name || '') : '')}`, onClick: () => commit(true) }, h(Icon, { name: 'cloudUp', size: 15 }), h('span', { className: 'vsg-grow' }, '提交并推送'), h('span', { className: 'vsg-menu-key' }, 'Commit & Push')),
              h('div', { className: 'vsg-menu-sep' }),
              h('button', { className: 'vsg-menu-item', role: 'menuitemcheckbox', 'aria-checked': amend, onClick: toggleAmend }, h(Icon, { name: 'history', size: 15 }), h('span', { className: 'vsg-grow' }, '修订上次提交（Amend）'), amend ? h(Icon, { name: 'check', size: 14 }) : null),
              status?.staged.length ? h('button', { className: 'vsg-menu-item', role: 'menuitem', disabled: busy !== '', onClick: () => { setCommitMenuOpen(false); act('unstageAll', 'unstage', { paths: status.staged.map(i => i.path) }, '已全部取消暂存') } }, h(Icon, { name: 'undo', size: 15 }), h('span', { className: 'vsg-grow' }, '取消暂存所有更改')) : null) : null)),
        h('div', { className: 'vsg-filter' }, h(Icon, { name: 'source', size: 13 }), h('input', { value: filter, placeholder: '筛选更改…', 'aria-label': '筛选更改', onChange: (e) => setFilter(e.target.value) }), filter ? h('button', { className: 'vsg-iconbtn', onClick: () => setFilter(''), title: '清除筛选' }, h(Icon, { name: 'close', size: 12 })) : null),
        h('div', { className: 'vsg-scm-scroll' },
          totalChanges === 0 ? h('div', { className: 'vsg-clean' }, h('div', { className: 'vsg-clean-icon' }, h(Icon, { name: 'check', size: 24 })), h('div', null, h('strong', null, '工作区干净'), h('div', { className: 'vsg-muted' }, '没有待提交的更改'))) : null,
          status?.conflicted.length ? h(Section, { title: '合并冲突', count: status.conflicted.filter(match).length, tone: 'red', open: openSections.conflicts, onToggle: () => toggle('conflicts') }, status.conflicted.filter(match).map(i => row(i, 'unstaged'))) : null,
          status?.staged.length ? h(Section, { title: '暂存的更改', count: status.staged.filter(match).length, tone: 'gray', open: openSections.staged, onToggle: () => toggle('staged'), action: h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '取消暂存所有更改', onClick: (e) => { e.stopPropagation(); if (busy === '') act('unstageAll', 'unstage', { paths: status.staged.map(i => i.path) }, '已全部取消暂存') } }, h(Icon, { name: 'undo', size: 14 })) }, status.staged.filter(match).map(i => row(i, 'staged'))) : null,
          status?.unstaged.length ? h(Section, { title: '更改', count: status.unstaged.filter(match).length, tone: 'gray', open: openSections.changes, onToggle: () => toggle('changes'), action: h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '暂存所有更改', onClick: (e) => { e.stopPropagation(); if (busy === '') act('stageAll', 'stage', { paths: status.unstaged.map(i => i.path) }, '已暂存全部更改') } }, h(Icon, { name: 'plus', size: 15 })) }, status.unstaged.filter(match).map(i => row(i, 'unstaged'))) : null,
          status?.untracked.length ? h(Section, { title: '未跟踪', count: status.untracked.filter(match).length, tone: 'gray', open: openSections.untracked, onToggle: () => toggle('untracked'), action: h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '暂存所有未跟踪文件', onClick: (e) => { e.stopPropagation(); if (busy === '') act('stageAll', 'stage', { paths: status.untracked.map(i => i.path) }, '已暂存未跟踪文件') } }, h(Icon, { name: 'plus', size: 15 })) }, status.untracked.filter(match).map(i => row(i, 'untracked'))) : null,
          h(Section, { title: '提交历史', count: undefined, open: openSections.history, onToggle: () => toggle('history'), action: h('button', { className: 'vsg-linkbtn', onClick: (e) => { e.stopPropagation(); open({ view: 'history', commit: commits[0]?.hash || null }) } }, '查看全部') },
            commits.length === 0 ? h('div', { className: 'vsg-side-empty' }, '尚无提交') : h('div', { className: 'vsg-history-list' }, commits.map((c, index) => {
              const isSelected = route.view === 'history' && (route.commit === c.hash || (!route.commit && index === 0))
              return h('div', { key: c.hash, className: `vsg-commit-row ${isSelected ? 'active' : ''}`, role: 'button', tabIndex: 0, title: `${c.short} ${c.subject}`, onClick: () => open({ view: 'history', commit: c.hash }) },
                h('div', { className: 'vsg-graph' }, h('span', { className: 'vsg-graph-line' }), h('span', { className: 'vsg-graph-dot' })),
                h('div', { className: 'vsg-commit-summary' }, h('div', { className: 'vsg-commit-subject' }, c.subject), h('div', { className: 'vsg-commit-meta' }, h('span', null, c.short), h('span', null, c.author), h('span', null, c.date), c.refs ? h('span', { className: 'vsg-ref' }, c.refs.split(',')[0].replace('HEAD -> ', '')) : null)))
            }))),
          h(Section, { title: '.github', count: gh ? gh.workflows.length + gh.issueTemplates.length + gh.prTemplates.length : undefined, tone: 'blue', open: openSections.github, onToggle: () => toggle('github'), action: h('button', { className: 'vsg-iconbtn vsg-rowbtn', title: '打开 .github 工作台', onClick: (e) => { e.stopPropagation(); open({ view: 'github', path: null }) } }, h(Icon, { name: 'external', size: 14 })) },
            gh ? h('div', { className: 'vsg-gh-summary' },
              h('div', { className: 'vsg-gh-summary-row', role: 'button', tabIndex: 0, onClick: () => open({ view: 'github', path: null }) }, h(Icon, { name: 'workflow', size: 15 }), h('span', null, '工作流'), h('span', { className: 'vsg-grow' }), h('span', { className: 'vsg-chip' }, gh.workflows.length)),
              h('div', { className: 'vsg-gh-summary-row', role: 'button', tabIndex: 0, onClick: () => open({ view: 'github', path: null }) }, h(Icon, { name: 'issue', size: 15 }), h('span', null, 'Issue 模板'), h('span', { className: 'vsg-grow' }), h('span', { className: 'vsg-chip' }, gh.issueTemplates.length)),
              h('div', { className: 'vsg-gh-summary-row', role: 'button', tabIndex: 0, onClick: () => open({ view: 'github', path: null }) }, h(Icon, { name: 'pull', size: 15 }), h('span', null, 'PR 模板'), h('span', { className: 'vsg-grow' }), h('span', { className: 'vsg-chip' }, gh.prTemplates.length)),
              h('div', { className: 'vsg-gh-files' }, gh.workflows.slice(0, 4).map(w => h('button', { key: w.path, className: 'vsg-gh-file', title: w.path, onClick: () => open({ view: 'github', path: w.path }) }, h(Icon, { name: 'workflow', size: 12 }), w.displayName)),
                gh.issueTemplates.slice(0, 3).map(i => h('button', { key: i.path, className: 'vsg-gh-file', title: i.path, onClick: () => open({ view: 'github', path: i.path }) }, h(Icon, { name: 'issue', size: 12 }), i.displayName)),
                gh.prTemplates.slice(0, 2).map(i => h('button', { key: i.path, className: 'vsg-gh-file', title: i.path, onClick: () => open({ view: 'github', path: i.path }) }, h(Icon, { name: 'pull', size: 12 }), i.displayName)))) : h('div', { className: 'vsg-side-empty' }, '未检测到 .github 目录')),
          status?.truncated ? h('div', { className: 'vsg-notice vsg-notice-warn', style: { margin: '8px 12px' } }, '更改数量过多，列表已截断。') : null
        ),
        identityPrompt ? h(IdentityDialog, {
          name: identityName, email: identityEmail, save: identitySave,
          error: identityError, errorField: identityErrorField,
          submitting: busy === 'commit' || busy === 'commitPush', amend,
          nameRef: identityNameRef,
          onName: (value) => { setIdentityName(value); if (identityErrorField === 'name') { setIdentityError(''); setIdentityErrorField('') } },
          onEmail: (value) => { setIdentityEmail(value); if (identityErrorField === 'email') { setIdentityError(''); setIdentityErrorField('') } },
          onSave: setIdentitySave, onSubmit: submitIdentity, onCancel: cancelIdentity,
        }) : null
      )
    }

    /* ------------------------------------------------------------- diff */
    function DiffViewer({ route, state, refreshKey, mutate, onOpen, widths }) {
      const [diff, setDiff] = useState(null)
      const [error, setError] = useState('')
      const [loading, setLoading] = useState(true)
      const [mode, setMode] = useState('split')
      const reqId = useRef(0)
      const load = useCallback(async () => {
        const id = ++reqId.current
        setLoading(true); setError('')
        try {
          const data = await rpc('diff', { cwd: state.cwd, path: route.path, kind: route.kind, commit: route.commit || undefined })
          if (id !== reqId.current) return
          if (data.ok) setDiff(data); else { setDiff(null); setError(data.error || '无法读取差异') }
        } catch (e) { if (id === reqId.current) { setDiff(null); setError(messageOf(e)) } }
        finally { if (id === reqId.current) setLoading(false) }
      }, [state.cwd, route.path, route.kind, route.commit, refreshKey])
      useEffect(() => { load() }, [load])
      const name = route.path.split('/').pop()
      const dir = route.path.includes('/') ? route.path.slice(0, route.path.lastIndexOf('/') + 1) : ''
      const entry = route.kind === 'staged' ? state.status?.staged.find(i => i.path === route.path) : route.kind === 'unstaged' ? state.status?.unstaged.find(i => i.path === route.path) : route.kind === 'untracked' ? state.status?.untracked.find(i => i.path === route.path) : null
      const pending = route.kind !== 'commit'
      const [busy, setBusy] = useState(false)
      const perform = async (action, okMessage) => {
        setBusy(true)
        try { await mutate(action, { paths: [route.path] }, okMessage); if (action === 'discard') onOpen({ view: 'changes' }) } finally { setBusy(false) }
      }
      return h('div', { className: 'vsg-editor' },
        h('div', { className: 'vsg-editor-tabs' },
          h('div', { className: 'vsg-editor-tab active' }, h(Icon, { name: pending ? 'file' : 'history', size: 14 }), h('span', { className: 'vsg-ellipsis' }, name), h('span', { className: 'vsg-tab-badge' }, route.kind === 'staged' ? '暂存' : route.kind === 'unstaged' ? '更改' : route.kind === 'untracked' ? '未跟踪' : '提交')),
          h('span', { className: 'vsg-grow' }),
          h('button', { className: 'vsg-iconbtn', title: '重新加载差异', onClick: load }, h(Icon, { name: 'refresh', size: 15 }))),
        h('div', { className: 'vsg-diff-toolbar' },
          h('div', { className: 'vsg-breadcrumb', title: route.path }, h('span', { className: 'vsg-muted' }, dir), h('strong', null, name)),
          pending && entry ? h('span', { className: `vsg-code vsg-tone-${fileBadge(entry).tone}`, title: fileBadge(entry).label }, fileBadge(entry).glyph) : null,
          h('span', { className: 'vsg-grow' }),
          diff && !diff.binary && !diff.tooLarge ? h('span', { className: 'vsg-diffstat' }, h('span', { className: 'vsg-stat-add' }, `+${diff.added ?? 0}`), h('span', { className: 'vsg-stat-del' }, `−${diff.removed ?? 0}`)) : null,
          diff && !diff.binary && !diff.tooLarge && diff.rows?.length ? h('div', { className: 'vsg-seg', role: 'group', 'aria-label': '差异布局' },
            h('button', { className: mode === 'split' ? 'active' : '', title: '并排显示', onClick: () => setMode('split') }, '并排'),
            h('button', { className: mode === 'inline' ? 'active' : '', title: '单列显示', onClick: () => setMode('inline') }, '内联')) : null,
          pending && route.kind === 'staged' ? h('button', { className: 'vsg-btn vsg-btn-sm', disabled: busy, onClick: () => perform('unstage', '已取消暂存') }, h(Icon, { name: 'undo', size: 13 }), '取消暂存') : null,
          pending && route.kind !== 'staged' ? h('button', { className: 'vsg-btn vsg-btn-sm', disabled: busy, onClick: () => perform('stage', '已暂存') }, h(Icon, { name: 'plus', size: 13 }), '暂存更改') : null,
          pending && route.kind === 'unstaged' && entry?.code !== 'U' ? h('button', { className: 'vsg-btn vsg-btn-sm vsg-btn-danger-ghost', disabled: busy, title: '放弃未暂存的更改', onClick: () => { if (window.confirm(`确定要放弃对 ${route.path} 的未暂存更改吗？\n\n此操作无法从界面撤销。`)) perform('discard', '已放弃更改') } }, h(Icon, { name: 'trash', size: 13 }), '放弃更改') : null),
        h('div', { className: 'vsg-diff-panes' },
          h('div', { className: 'vsg-pane-label vsg-pane-old' }, h('span', { className: 'vsg-ellipsis' }, diff?.path ? `${diff.originalLabel || '原始'} · ${route.path}` : route.path), diff && !diff.binary && !diff.tooLarge ? h('span', { className: 'vsg-muted' }, `${diff.originalLines ?? 0} 行`) : null),
          mode === 'split' ? h('div', { className: 'vsg-pane-label vsg-pane-new' }, h('span', { className: 'vsg-ellipsis' }, diff?.path ? `${diff.modifiedLabel || '修改后'} · ${route.path}` : route.path), diff && !diff.binary && !diff.tooLarge ? h('span', { className: 'vsg-muted' }, `${diff.modifiedLines ?? 0} 行`) : null) : null),
        h('div', { className: 'vsg-diff-scroll' },
          loading ? h('div', { className: 'vsg-center-fill' }, h(Spinner, { label: '正在计算差异…' })) :
          error ? h(EmptyState, { icon: 'warn', title: '无法显示差异', action: h('button', { className: 'vsg-btn vsg-btn-primary', onClick: load }, '重试') }, error) :
          diff?.binary ? h(EmptyState, { icon: 'file', title: '二进制文件', children: ['无法以文本方式显示差异。', h('br'), `${diff.originalSize} 字节 → ${diff.modifiedSize} 字节`] }) :
          diff?.tooLarge ? h(EmptyState, { icon: 'warn', title: '文件过大，已跳过逐行对比', children: [`原始 ${diff.originalSize} 字节，修改后 ${diff.modifiedSize} 字节。`, h('br'), '可使用 git diff 查看完整内容。'] }) :
          diff?.rows?.length === 0 ? h(EmptyState, { icon: 'check', title: '没有文本差异', children: '文件内容相同。' }) :
          diff ? (mode === 'split' ? h(SplitDiff, { rows: diff.rows, widths }) : h(InlineDiff, { rows: diff.rows })) : null,
          diff?.truncated ? h('div', { className: 'vsg-notice vsg-notice-warn', style: { margin: 12 } }, '差异内容超出显示上限，仅展示部分结果。') : null))
    }
    function signOf(row, side) {
      if (side === 'left') return row.type === 'delete' ? '−' : row.type === 'change' ? '−' : ' '
      return row.type === 'insert' ? '+' : row.type === 'change' ? '+' : ' '
    }
    function sideClass(row, side) {
      if (row.type === 'equal') return ''
      if (row.type === 'change') return side === 'left' ? 'del' : 'add'
      if (row.type === 'delete') return side === 'left' ? 'del' : 'empty'
      return side === 'left' ? 'empty' : 'add'
    }
    function SplitDiff({ rows, widths }) {
      const leftWidth = Math.max(180, widths.left / (widths.left + widths.right) * 100)
      const rendered = rows.map((row, i) => {
        const lc = sideClass(row, 'left')
        const rc = sideClass(row, 'right')
        return h('tr', { key: i, className: 'vsg-drow' },
          h('td', { className: `vsg-ln ${lc}` }, row.left?.no ?? ''),
          h('td', { className: `vsg-sign ${lc}`, style: { borderLeftWidth: 3 } }, signOf(row, 'left')),
          h('td', { className: `vsg-code-cell ${lc}` }, row.left?.text ?? ''),
          h('td', { className: `vsg-ln ${rc}`, style: { borderLeft: '1px solid var(--vsg-border)' } }, row.right?.no ?? ''),
          h('td', { className: `vsg-sign ${rc}` }, signOf(row, 'right')),
          h('td', { className: `vsg-code-cell ${rc}` }, row.right?.text ?? ''))
      })
      return h('table', { className: 'vsg-diff-table vsg-split', style: { '--vsg-old-ratio': `${leftWidth}%` } },
        h('colgroup', null, h('col', { style: { width: 50 } }), h('col', { style: { width: 22 } }), h('col', null), h('col', { style: { width: 50 } }), h('col', { style: { width: 22 } }), h('col', { style: { width: `${100 - leftWidth}%` } })),
        h('tbody', null, rendered))
    }
    function InlineDiff({ rows }) {
      const rendered = rows.map((row, i) => {
        if (row.type === 'equal') return h('tr', { key: i, className: 'vsg-drow' }, h('td', { className: 'vsg-ln' }, row.left?.no ?? ''), h('td', { className: 'vsg-ln' }, row.right?.no ?? ''), h('td', { className: 'vsg-sign' }, ' '), h('td', { className: 'vsg-code-cell' }, row.left?.text ?? ''))
        const lines = []
        if (row.left) lines.push(h('tr', { key: `${i}l`, className: 'vsg-drow' }, h('td', { className: 'vsg-ln del' }, row.left.no), h('td', { className: 'vsg-ln del' }), h('td', { className: 'vsg-sign del' }, '−'), h('td', { className: 'vsg-code-cell del' }, row.left.text)))
        if (row.right) lines.push(h('tr', { key: `${i}r`, className: 'vsg-drow' }, h('td', { className: 'vsg-ln add' }), h('td', { className: 'vsg-ln add' }, row.right.no), h('td', { className: 'vsg-sign add' }, '+'), h('td', { className: 'vsg-code-cell add' }, row.right.text)))
        return lines
      })
      return h('table', { className: 'vsg-diff-table vsg-inline' }, h('colgroup', null, h('col', { style: { width: 52 } }), h('col', { style: { width: 52 } }), h('col', { style: { width: 24 } }), h('col', null)), h('tbody', null, rendered))
    }

    /* ----------------------------------------------------------- history */
    function HistoryView({ route, state, refreshKey, onOpen }) {
      const [detail, setDetail] = useState(null)
      const [error, setError] = useState('')
      const [loading, setLoading] = useState(false)
      const target = route.commit || state.commits[0]?.hash || null
      useEffect(() => {
        if (!target) { setDetail(null); return }
        let alive = true
        setLoading(true); setError('')
        rpc('commitDetail', { cwd: state.cwd, commit: target }).then(data => {
          if (!alive) return
          if (data.ok) setDetail(data); else { setDetail(null); setError(data.error || '读取提交失败') }
        }).catch(e => { if (alive) { setDetail(null); setError(messageOf(e)) } }).finally(() => { if (alive) setLoading(false) })
        return () => { alive = false }
      }, [state.cwd, target, refreshKey])
      if (!target) return h('div', { className: 'vsg-editor' }, h(EmptyState, { icon: 'history', title: '尚无提交历史', children: '完成第一次提交后，历史会显示在这里。' }))
      return h('div', { className: 'vsg-editor vsg-history-view' },
        h('div', { className: 'vsg-editor-tabs' }, h('div', { className: 'vsg-editor-tab active' }, h(Icon, { name: 'history', size: 14 }), '提交详情')),
        loading && !detail ? h('div', { className: 'vsg-center-fill' }, h(Spinner, { label: '正在读取提交…' })) :
        error ? h(EmptyState, { icon: 'warn', title: '无法读取提交', children: error }) :
        detail ? h('div', { className: 'vsg-commit-detail' },
          h('div', { className: 'vsg-commit-card' },
            h('div', { className: 'vsg-commit-card-head' }, h('h2', null, detail.commit.subject), h('CopyButton', { value: detail.commit.hash, label: '复制完整 SHA' })),
            h('div', { className: 'vsg-commit-refs' }, detail.commit.refs ? detail.commit.refs.split(',').map(r => h(Badge, { key: r, tone: 'blue' }, r.trim())) : null),
            h('div', { className: 'vsg-commit-author' }, h('span', { className: 'vsg-avatar' }, (detail.commit.author || '?').slice(0, 1).toUpperCase()), h('div', null, h('div', { className: 'vsg-strong' }, detail.commit.author), h('div', { className: 'vsg-muted' }, detail.commit.email))),
            h('div', { className: 'vsg-commit-facts' }, h('div', null, h('span', { className: 'vsg-muted' }, '提交'), h('code', null, detail.commit.hash)), h('div', null, h('span', { className: 'vsg-muted' }, '日期'), h('span', null, detail.commit.date)), detail.commit.parents.length ? h('div', null, h('span', { className: 'vsg-muted' }, '父提交'), h('span', null, detail.commit.parents.map(p => p.slice(0, 8)).join('、'))) : null)),
          h('div', { className: 'vsg-changed-title' }, h('span', null, '更改的文件'), h('span', { className: 'vsg-count' }, detail.files.length)),
          detail.files.length === 0 ? h('div', { className: 'vsg-side-empty' }, '没有文件更改（合并提交或空提交）') : h('div', { className: 'vsg-changed-files' }, detail.files.map((f, i) => {
            const b = fileBadge(f)
            const selected = route.path === f.path && route.kind === 'commit'
            return h('button', { key: `${f.path}:${i}`, className: `vsg-changed-file ${selected ? 'active' : ''}`, onClick: () => onOpen({ view: 'history', commit: detail.commit.hash, kind: 'commit', path: f.path }) },
              h('span', { className: `vsg-code vsg-tone-${b.tone}` }, b.glyph), h('span', { className: 'vsg-changed-path' }, f.origPath ? `${f.origPath} → ${f.path}` : f.path), h(Icon, { name: 'chevronRight', size: 14 }))
          })), detail.stat ? h('pre', { className: 'vsg-commit-stat' }, detail.stat) : null,
          h('div', { className: 'vsg-changed-title' }, '提交消息'), h('pre', { className: 'vsg-commit-message' }, detail.message.split('\n').slice(1).join('\n').trim() || detail.commit.subject)) : null)
    }

    /* ------------------------------------------------------------ github */
    const WORKFLOW_STEPS = ['触发事件', '读取工作流配置', '分配 Jobs / Runners']
    function fileKindInfo(file) {
      if (file.kind === 'workflow') return { icon: 'workflow', label: 'GitHub Actions 工作流', tone: 'blue' }
      if (file.kind === 'issueTemplate') return { icon: 'issue', label: 'Issue 模板', tone: 'green' }
      if (file.kind === 'prTemplate') return { icon: 'pull', label: 'Pull Request 模板', tone: 'purple' }
      if (file.kind === 'funding') return { icon: 'star', label: '赞助配置', tone: 'orange' }
      if (file.kind === 'codeowners') return { icon: 'shield', label: '代码所有者', tone: 'blue' }
      if (file.kind === 'dependabot') return { icon: 'shield', label: 'Dependabot 配置', tone: 'green' }
      return { icon: 'file', label: '仓库配置文件', tone: 'gray' }
    }
    function FileSource({ file }) {
      if (!file.content && file.binary) return h('div', { className: 'vsg-side-empty' }, '二进制文件，无法预览。')
      if (!file.content) return h('div', { className: 'vsg-side-empty' }, '文件为空。')
      return h('div', { className: 'vsg-source-wrap' },
        file.truncated ? h('div', { className: 'vsg-notice vsg-notice-warn', style: { margin: '8px 12px' } }, '文件较大，仅预览前部内容。') : null,
        h('pre', { className: 'vsg-source' }, file.content.split('\n').map((line, i) => h('div', { key: i, className: 'vsg-source-line' }, h('span', { className: 'vsg-source-no' }, i + 1), h('span', { className: 'vsg-source-text' }, line || ' ')))))
    }
    function GithubFileView({ file, onOpen, refreshKey, cwd }) {
      const info = fileKindInfo(file)
      const [showRaw, setShowRaw] = useState(false)
      return h('div', { className: 'vsg-github-fileview' },
        h('div', { className: 'vsg-gh-file-head' }, h('div', { className: `vsg-gh-kind-icon vsg-tone-${info.tone}` }, h(Icon, { name: info.icon, size: 20 })), h('div', { className: 'vsg-grow' }, h('div', { className: 'vsg-gh-file-title' }, file.displayName || pathBase(file.path)), h('div', { className: 'vsg-muted vsg-mono' }, file.path)), h(Badge, { tone: info.tone }, info.label), h(CopyButton, { value: file.path, label: '复制路径' })),
        file.kind === 'workflow' ? h('div', { className: 'vsg-gh-detail' },
          h('div', { className: 'vsg-gh-detail-grid' },
            h('div', null, h('div', { className: 'vsg-field-label' }, '工作流名称'), h('div', null, file.name || h('span', { className: 'vsg-muted' }, '未命名（使用文件名）'))),
            h('div', null, h('div', { className: 'vsg-field-label' }, '配置文件'), h('div', null, pathBase(file.path))),
            h('div', null, h('div', { className: 'vsg-field-label' }, '触发事件'), h('div', { className: 'vsg-chips' }, file.triggers.length ? file.triggers.map(t => h('code', { key: t, className: 'vsg-trigger' }, triggerLabel(t))) : h('span', { className: 'vsg-muted' }, '未识别到触发器'))),
            h('div', null, h('div', { className: 'vsg-field-label' }, '定义的任务'), h('div', { className: 'vsg-chips' }, file.jobs.length ? file.jobs.map(j => h('span', { key: j, className: 'vsg-job-chip' }, h(Icon, { name: 'play', size: 10 }), j)) : h('span', { className: 'vsg-muted' }, '未识别到任务')))),
          h('div', { className: 'vsg-flow' }, file.triggers.length ? file.triggers.map(t => h('code', { key: t, className: 'vsg-flow-node trigger' }, triggerLabel(t))).slice(0, 4) : null,
            h('span', { className: 'vsg-flow-arrow' }, '⟶'), h('span', { className: 'vsg-flow-node' }, 'Runner 调度'), h('span', { className: 'vsg-flow-arrow' }, '⟶'),
            file.jobs.slice(0, 6).map((j, i) => h('span', { key: j, className: 'vsg-flow-job' }, i > 0 ? h('span', { className: 'vsg-flow-arrow' }, '·') : null, h('span', { className: 'vsg-flow-node job' }, h(Icon, { name: 'play', size: 10 }), j))))) :
        file.kind === 'issueTemplate' ? h('div', { className: 'vsg-gh-detail' },
          file.disabled ? h('div', { className: 'vsg-notice vsg-notice-warn' }, h(Icon, { name: 'warn', size: 14 }), '此模板文件处于禁用状态，模板选择器不会展示它。') : null,
          h('div', { className: 'vsg-gh-detail-grid' },
            h('div', null, h('div', { className: 'vsg-field-label' }, '模板名称'), h('div', null, file.name || '—')),
            h('div', null, h('div', { className: 'vsg-field-label' }, '默认标题'), h('div', null, file.title || '—')),
            h('div', { className: 'vsg-gh-span' }, h('div', { className: 'vsg-field-label' }, '用途说明'), h('div', null, file.description || '—')),
            file.labels?.length ? h('div', { className: 'vsg-gh-span' }, h('div', { className: 'vsg-field-label' }, '自动标签'), h('div', { className: 'vsg-chips' }, file.labels.map(l => h('span', { key: l, className: 'vsg-label-chip' }, l)))) : null)) :
        file.kind === 'prTemplate' ? h('div', { className: 'vsg-gh-detail' }, h('div', { className: 'vsg-info-strip' }, h(Icon, { name: 'info', size: 16 }), '创建 Pull Request 时，此 Markdown 内容会自动填入描述框。')) :
        file.kind === 'funding' && file.platforms?.length ? h('div', { className: 'vsg-gh-detail' }, h('div', { className: 'vsg-info-strip' }, h(Icon, { name: 'star', size: 16 }), '支持的赞助平台：', h('div', { className: 'vsg-chips' }, file.platforms.map(p => h('span', { key: p, className: 'vsg-label-chip' }, p))))) : null,
        h('div', { className: 'vsg-source-actions' },
          h('button', { className: 'vsg-btn vsg-btn-sm', onClick: () => setShowRaw(s => !s) }, h(Icon, { name: 'code', size: 13 }), showRaw ? '收起原始内容' : '查看原始内容'),
          h('button', { className: 'vsg-linkbtn', onClick: () => onOpen({ view: 'changes', kind: file.raw !== undefined ? 'unstaged' : 'untracked', path: file.path }) }, '在更改中打开此文件', h(Icon, { name: 'chevronRight', size: 12 }))),
        showRaw ? h(FileSource, { file }) : null)
    }
    const pathBase = (p) => String(p || '').split('/').pop()
    function GithubFileCard({ file, onClick }) {
      const info = fileKindInfo(file)
      const subtitle = file.kind === 'workflow' ? [file.name && `name: ${file.name}`, file.triggers.length ? file.triggers.slice(0, 3).join(' · ') : '', file.jobs.length ? `${file.jobs.length} 个 job` : ''].filter(Boolean).join('  ·  ')
        : file.kind === 'issueTemplate' ? (file.description || (file.disabled ? '已禁用' : 'Issue 表单/模板'))
        : file.kind === 'prTemplate' ? '创建 PR 时自动填充描述' : `${Math.max(1, Math.round(file.size / 1024))} KB · .github 配置`
      return h('button', { className: `vsg-gh-card ${file.disabled ? 'disabled' : ''}`, onClick, title: file.path },
        h('div', { className: `vsg-gh-card-icon vsg-tone-${info.tone}` }, h(Icon, { name: info.icon, size: 18 })),
        h('div', { className: 'vsg-gh-card-body' }, h('div', { className: 'vsg-gh-card-title' }, h('span', { className: 'vsg-ellipsis' }, file.displayName || pathBase(file.path)), file.disabled ? h(Badge, { tone: 'gray' }, '已禁用') : null), h('div', { className: 'vsg-gh-card-sub vsg-ellipsis' }, subtitle || file.path), h('div', { className: 'vsg-gh-card-path vsg-mono vsg-muted vsg-ellipsis' }, file.path)),
        h(Icon, { name: 'chevronRight', size: 15, className: 'vsg-gh-card-arrow' }))
    }
    function LocalGithubView({ github, route, state, refreshKey, onOpen }) {
      const file = route.path ? github?.files.find(f => f.path === route.path) : null
      if (route.path && !file) return h(EmptyState, { icon: 'warn', title: '找不到该 .github 文件', action: h('button', { className: 'vsg-btn', onClick: () => onOpen({ view: 'github', path: null }) }, '返回概览') }, route.path)
      if (file) return h('div', { className: 'vsg-github-local' },
        h('div', { className: 'vsg-local-nav' }, h('button', { className: 'vsg-linkbtn', onClick: () => onOpen({ view: 'github', path: null }) }, '← 返回 .github 概览'), h('span', { className: 'vsg-grow' }), h('span', { className: 'vsg-muted vsg-mono' }, `${github.files.length} 个文件`)),
        h(GithubFileView, { file, onOpen, refreshKey, cwd: state.cwd }))
      if (!github) return h(EmptyState, { icon: 'github', title: '未检测到 .github 目录', children: '当前工作区根目录没有 .github。你可以在这里查看 GitHub 远程信息，或创建 .github/workflows 等目录来配置 GitHub 功能。' })
      const groups = [
        { title: 'GitHub Actions 工作流', hint: '.github/workflows/*.yml', files: github.workflows, empty: '没有工作流定义' },
        { title: 'Issue 模板', hint: '.github/ISSUE_TEMPLATE', files: github.issueTemplates, empty: '没有 Issue 模板' },
        { title: 'Pull Request 模板', hint: 'pull_request_template.md', files: github.prTemplates, empty: '没有 PR 模板' },
        { title: '其他 GitHub 配置', hint: 'FUNDING / CODEOWNERS / Dependabot 等', files: github.others, empty: '没有其他配置' },
      ]
      return h('div', { className: 'vsg-github-local' },
        h('div', { className: 'vsg-gh-hero' },
          h('div', { className: 'vsg-gh-hero-icon' }, h(Icon, { name: 'github', size: 30 })),
          h('div', { className: 'vsg-grow' }, h('h2', null, '已识别 ', h('code', null, '.github'), ' 目录'), h('p', null, '已解析仓库中的 GitHub 工作流与协作模板。本地读取，不需要网络或 GitHub 登录。')),
          h('div', { className: 'vsg-gh-hero-stats' }, h('div', null, h('strong', null, github.files.length), h('span', null, '文件')), h('div', null, h('strong', null, github.workflows.length), h('span', null, '工作流')), h('div', null, h('strong', null, github.issueTemplates.length), h('span', null, 'Issue 模板')))),
        github.issueConfig && github.issueConfig.blankIssuesEnabled === false ? h('div', { className: 'vsg-info-strip vsg-mb' }, h(Icon, { name: 'info', size: 15 }), h('span', null, 'Issue 配置：', h('code', null, 'blank_issues_enabled: false'), '，空白 Issue 已关闭，必须选择模板。')) : null,
        groups.map(group => group.files.length ? h('section', { key: group.title, className: 'vsg-gh-group' },
          h('div', { className: 'vsg-gh-group-head' }, h('h3', null, group.title), h('span', { className: 'vsg-count' }, group.files.length), h('span', { className: 'vsg-grow' }), h('span', { className: 'vsg-muted vsg-mono vsg-small' }, group.hint)),
          h('div', { className: 'vsg-gh-cards' }, group.files.map(f => h(GithubFileCard, { key: f.path, file: f, onClick: () => onOpen({ view: 'github', path: f.path }) })))) : null),
        github.others.some(f => f.kind === 'other') ? h('details', { className: 'vsg-gh-other' }, h('summary', null, `其他文件（${github.files.length} 个文件中的未分类项）`), h('div', { className: 'vsg-gh-other-list' }, github.files.filter(f => !groups.some(g => g.files.includes(f))).map(f => h('button', { key: f.path, className: 'vsg-gh-other-item', onClick: () => onOpen({ view: 'github', path: f.path }) }, h(Icon, { name: 'file', size: 13 }), h('span', { className: 'vsg-mono' }, f.path))))) : null)
    }
    function OnlineGithubView({ repo, state, onOpen }) {
      const remote = state.remotes?.find(r => r.github) || null
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(false)
      const [error, setError] = useState('')
      const [nonce, setNonce] = useState(0)
      const [refresh, setRefresh] = useState(false)
      useEffect(() => {
        if (!remote) { setData(null); setError(''); setLoading(false); return }
        let alive = true
        setLoading(true); setError('')
        rpc('remote', { owner: remote.owner, repo: remote.repo, refresh }).then(result => {
          if (!alive) return
          if (result.ok) { setData(result); setError('') } else { setData(null); setError(result.error || 'GitHub 请求失败') }
        }).catch(e => { if (alive) { setData(null); setError(messageOf(e)) } }).finally(() => { if (alive) setLoading(false) })
        return () => { alive = false }
      }, [remote?.owner, remote?.repo, nonce])
      if (!remote) return h(EmptyState, { icon: 'cloudOff', title: '没有可用的 GitHub 远程仓库', children: '当前仓库没有指向 github.com 的远程地址。你可以在仓库中添加 GitHub remote 后刷新。' })
      const reload = (hard) => { setRefresh(Boolean(hard)); setNonce(n => n + 1) }
      if (loading && !data) return h('div', { className: 'vsg-center-fill' }, h(Spinner, { label: `正在连接 github.com/${remote.owner}/${remote.repo}…` }))
      if (error && !data) return h('div', { className: 'vsg-center-fill' }, h(EmptyState, { icon: 'cloudOff', title: 'GitHub 在线服务暂不可用', action: h('button', { className: 'vsg-btn vsg-btn-primary', onClick: () => reload(true) }, h(Icon, { name: 'refresh', size: 14 }), '重试') }, h('div', { className: 'vsg-gh-error-msg' }, error), h('div', { className: 'vsg-muted', style: { marginTop: 8 } }, '本地 Git 操作与 .github 识别不受影响，可切换到“本地 .github”继续使用。'), h('div', { className: 'vsg-muted', style: { marginTop: 6 } }, `仓库：${remote.owner}/${remote.repo}`)))
      if (!data) return null
      const r = data.repo
      return h('div', { className: 'vsg-github-online' },
        h('div', { className: 'vsg-gh-hero' }, h('div', { className: 'vsg-gh-hero-icon' }, h(Icon, { name: 'github', size: 30 })),
          h('div', { className: 'vsg-grow' }, h('h2', null, r.fullName, r.private ? h(Badge, { tone: 'orange', style: { marginLeft: 8 } }, 'Private') : null), h('p', null, r.description || '该仓库没有填写描述。')),
          h('div', { className: 'vsg-gh-hero-stats' }, h('div', null, h('strong', null, r.stars), h('span', null, h(Icon, { name: 'star', size: 11 }), ' Stars')), h('div', null, h('strong', null, r.forks), h('span', null, h(Icon, { name: 'fork', size: 11 }), ' Forks'))),
          h('button', { className: 'vsg-iconbtn', title: '刷新远程信息', onClick: () => reload(true) }, h(Icon, { name: 'refresh', size: 15 }))),
        h('div', { className: 'vsg-online-meta' }, h(Badge, { tone: 'green' }, '在线'), data.authenticated ? h(Badge, { tone: 'blue' }, '已认证') : h(Badge, { tone: 'gray' }, '匿名访问'), r.defaultBranch ? h('span', { className: 'vsg-muted' }, '默认分支 ', h('code', null, r.defaultBranch)) : null, h('span', { className: 'vsg-grow' }), h('a', { className: 'vsg-linkbtn', href: r.htmlUrl, target: '_blank', rel: 'noopener noreferrer' }, '在 GitHub 打开', h(Icon, { name: 'external', size: 12 })),
          h('span', { className: 'vsg-muted vsg-small' }, data.warning?.length ? '部分数据刷新受限' : `更新于 ${new Date(data.fetchedAt).toLocaleTimeString()}`)),
        data.warning?.length ? h('div', { className: 'vsg-online-warnings' }, data.warning.map((w, i) => h('div', { key: i, className: 'vsg-notice vsg-notice-warn' }, h(Icon, { name: 'warn', size: 14 }), w))) : null,
        h('div', { className: 'vsg-online-grid' },
          h('section', { className: 'vsg-online-card' },
            h('h3', null, h(Icon, { name: 'play', size: 15 }), 'Actions 运行'),
            data.runs.length ? data.runs.map(run => {
              const m = STATUS_META[run.status === 'completed' ? run.conclusion : run.status] || [run.status, 'gray']
              return h('a', { key: run.id, className: 'vsg-online-row', href: run.htmlUrl, target: '_blank', rel: 'noopener noreferrer' },
                h('span', { className: `vsg-dot vsg-tone-${m[1]}` }),
                h('div', { className: 'vsg-grow' },
                  h('div', { className: 'vsg-online-title' }, h('span', { className: 'vsg-ellipsis' }, `${run.name} #${run.number}`), h(Badge, { tone: m[1] }, m[0])),
                  h('div', { className: 'vsg-muted vsg-small vsg-ellipsis' }, `${run.displayTitle || ''} · ${run.branch || ''} · ${timeAgo(run.updatedAt)}`)))
            }) : h('div', { className: 'vsg-side-empty' }, '暂无工作流运行记录')),
          data.pulls ? h('section', { className: 'vsg-online-card' },
            h('h3', null, h(Icon, { name: 'pull', size: 15 }), 'Pull Requests', h('span', { className: 'vsg-count' }, data.pulls.length)),
            data.pulls.length ? data.pulls.map(p => h('a', { key: p.number, className: 'vsg-online-row', href: p.htmlUrl, target: '_blank', rel: 'noopener noreferrer' },
              h('span', { className: 'vsg-pr-number' }, `#${p.number}`),
              h('div', { className: 'vsg-grow' }, h('div', { className: 'vsg-online-title' }, p.title, p.draft ? h(Badge, { tone: 'gray' }, '草稿') : null), h('div', { className: 'vsg-muted vsg-small vsg-ellipsis' }, `${p.user} · ${p.head} → ${p.base} · ${timeAgo(p.updatedAt)}`)))) : h('div', { className: 'vsg-side-empty' }, '没有打开的 Pull Request')) : null,
          data.issues ? h('section', { className: 'vsg-online-card' },
            h('h3', null, h(Icon, { name: 'issue', size: 15 }), 'Issues', h('span', { className: 'vsg-count' }, data.issues.length)),
            data.issues.length ? data.issues.map(i => h('a', { key: i.number, className: 'vsg-online-row', href: i.htmlUrl, target: '_blank', rel: 'noopener noreferrer' },
              h('span', { className: 'vsg-issue-number' }, `#${i.number}`),
              h('div', { className: 'vsg-grow' }, h('div', { className: 'vsg-online-title' }, i.title), h('div', { className: 'vsg-muted vsg-small vsg-ellipsis' }, `${i.user} · ${timeAgo(i.updatedAt)}${i.labels.length ? ' · ' + i.labels.join(' / ') : ''}`)))) : h('div', { className: 'vsg-side-empty' }, '没有打开的 Issue')) : null))
    }
    function GithubView({ route, state, refreshKey, onOpen }) {
      const [tab, setTab] = useState('local')
      const hasGithub = Boolean(state.github)
      const tabs = [{ id: 'local', label: '本地 .github', icon: 'code' }, { id: 'online', label: 'GitHub 在线', icon: 'github' }]
      return h('div', { className: 'vsg-editor vsg-github-view' },
        h('div', { className: 'vsg-editor-tabs' },
          h('div', { className: 'vsg-editor-tab active' }, h(Icon, { name: 'github', size: 14 }), 'GitHub', hasGithub ? h('span', { className: 'vsg-tab-badge' }, '已识别 .github') : null),
          h('span', { className: 'vsg-grow' }),
          h('div', { className: 'vsg-seg', role: 'tablist' }, tabs.map(t => h('button', { key: t.id, role: 'tab', 'aria-selected': tab === t.id, className: tab === t.id ? 'active' : '', onClick: () => setTab(t.id) }, h(Icon, { name: t.icon, size: 12 }), t.label)))),
        h('div', { className: 'vsg-github-scroll' }, tab === 'local' ? h(LocalGithubView, { github: state.github, route, state, refreshKey, onOpen }) : h(OnlineGithubView, { repo: state.remotes?.find(r => r.github), state, onOpen })))
    }

    /* -------------------------------------------------------------- shell */
    function WorkspaceSafe({ state, route, refreshKey, mutate, onOpen }) {
      if (route.view === 'history') return route.path && route.kind === 'commit' ? h(DiffViewer, { route, state, refreshKey, mutate, onOpen, widths: { left: 520, right: 520 } }) : h(HistoryView, { route, state, refreshKey, onOpen })
      if (route.view === 'github') return h(GithubView, { route, state, refreshKey, onOpen })
      if (route.path && route.kind) return h(DiffViewer, { route, state, refreshKey, mutate, onOpen, widths: { left: 560, right: 560 } })
      return h('div', { className: 'vsg-editor' }, h(Welcome, { state, onOpen }))
    }
    function Welcome({ state, onOpen }) {
      const s = state.status
      return h('div', { className: 'vsg-welcome' },
        h('div', { className: 'vsg-welcome-art' }, h(Icon, { name: 'source', size: 54 })),
        h('h2', null, '源代码管理'),
        h('p', null, '当前仓库 ', h('code', null, state.name), ' 位于分支 ', h('code', null, state.branch?.detached ? 'HEAD' : state.branch?.name || '—'), '。从左侧选择一条更改查看并排差异，或浏览提交历史与 .github 配置。'),
        h('div', { className: 'vsg-welcome-actions' },
          h('button', { className: 'vsg-btn vsg-btn-primary', disabled: !(s.staged.length || s.unstaged.length || s.untracked.length), onClick: () => { const first = s.unstaged[0] || s.staged[0] || s.untracked[0]; if (first) onOpen({ view: 'changes', kind: s.unstaged.includes(first) ? 'unstaged' : s.staged.includes(first) ? 'staged' : 'untracked', path: first.path }) } }, h(Icon, { name: 'code', size: 14 }), '查看第一条更改'),
          h('button', { className: 'vsg-btn', onClick: () => onOpen({ view: 'history', commit: state.commits[0]?.hash || null }) }, h(Icon, { name: 'history', size: 14 }), '打开提交历史'),
          h('button', { className: 'vsg-btn', onClick: () => onOpen({ view: 'github', path: null }) }, h(Icon, { name: 'github', size: 14 }), '打开 .github 工作台')),
        h('div', { className: 'vsg-welcome-cards' },
          h('div', { className: 'vsg-welcome-card' }, h('div', { className: 'vsg-wc-num' }, s.staged.length), h('div', { className: 'vsg-wc-label' }, '已暂存的更改'), h('div', { className: 'vsg-muted vsg-small' }, '将被包含在下次提交中')),
          h('div', { className: 'vsg-welcome-card' }, h('div', { className: 'vsg-wc-num' }, s.unstaged.length + s.untracked.length), h('div', { className: 'vsg-wc-label' }, '工作区更改'), h('div', { className: 'vsg-muted vsg-small' }, `${s.untracked.length} 个未跟踪文件`)),
          h('div', { className: 'vsg-welcome-card' }, h('div', { className: 'vsg-wc-num' }, state.commits.length), h('div', { className: 'vsg-wc-label' }, '最近提交'), h('div', { className: 'vsg-muted vsg-small' }, state.commits[0] ? `${state.commits[0].short} · ${state.commits[0].author}` : '尚无提交')),
          h('div', { className: 'vsg-welcome-card' }, h('div', { className: 'vsg-wc-num' }, state.github ? state.github.workflows.length : '—'), h('div', { className: 'vsg-wc-label' }, 'GitHub 工作流'), h('div', { className: 'vsg-muted vsg-small' }, state.github ? `已识别 ${state.github.files.length} 个 .github 文件` : '未检测到 .github 目录'))))
    }

    function BranchBar({ state, mutate, setNotice }) {
      const [open, setOpen] = useState(false)
      const [creating, setCreating] = useState(false)
      const [name, setName] = useState('')
      const [busy, setBusy] = useState('')
      const ref = useRef(null)
      useEffect(() => {
        if (!open) return
        const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
        document.addEventListener('mousedown', close)
        return () => document.removeEventListener('mousedown', close)
      }, [open])
      if (!state?.ok) return null
      const branch = state.branch || {}
      const ahead = Number(branch.ahead) || 0
      const behind = Number(branch.behind) || 0
      const remotes = Array.isArray(state.remotes) ? state.remotes : []
      const primaryRemote = remotes.find(r => r.name === 'origin') || remotes[0] || null
      const canNetwork = !branch.detached && !branch.unborn
      const hasUpstream = Boolean(branch.upstream)
      const dirty = state.status.staged.length + state.status.unstaged.length + state.status.untracked.length + state.status.conflicted.length
      const doSwitch = async (target, isNew) => {
        if (busy) return
        if (!isNew && dirty && !window.confirm(`切换到分支 ${target} 可能会保留或冲突当前未提交的更改。\n\n确定继续吗？`)) return
        setBusy(isNew ? 'create' : 'switch')
        try {
          const r = await mutate(isNew ? 'createBranch' : 'switchBranch', { name: target }, isNew ? `已创建并切换到分支 ${target}` : `已切换到分支 ${target}`)
          if (r?.ok) { setOpen(false); setCreating(false); setName('') }
        } finally { setBusy('') }
      }
      const runRemote = async (kind) => {
        if (busy) return
        let question = ''
        if (kind === 'sync') {
          if (ahead > 0 && behind > 0) {
            setNotice({ type: 'warn', text: `本地与 ${branch.upstream} 已分叉（${ahead}↑ ${behind}↓）。请先在终端手动 rebase 或 merge，再回来同步。` })
            return
          }
          if (behind > 0) question = `本地分支比 ${branch.upstream} 落后 ${behind} 个提交${ahead > 0 ? `，并领先 ${ahead} 个提交` : ''}。\n\n将从上游拉取（仅快进）${ahead > 0 ? '，再把本地提交推送到上游' : ''}。继续吗？`
          else if (ahead > 0) question = `将把 ${ahead} 个本地提交推送到 ${branch.upstream}，并检查上游是否有新提交。\n\n继续吗？`
          else question = `将连接 ${branch.upstream}，检查远程更新并尝试快进拉取，然后推送本地提交。\n\n继续吗？`
        } else if (kind === 'publish') {
          question = `当前分支 ${branch.name} 尚未设置上游。\n\n将把该分支发布到 ${primaryRemote.name}/${branch.name}，并把 ${primaryRemote.name} 设为上游。继续吗？`
        } else if (kind === 'push') {
          question = ahead > 0
            ? `将把 ${ahead} 个本地提交推送到 ${branch.upstream}。\n\n继续吗？`
            : `将检查并推送到 ${branch.upstream}。如果没有新的本地提交，远程不会发生变化。\n\n继续吗？`
        } else if (kind === 'pull') {
          question = behind > 0
            ? `将从 ${branch.upstream} 拉取 ${behind} 个提交（仅快进）。\n\n继续吗？`
            : `将连接 ${branch.upstream} 并拉取最新更改（仅快进）。\n\n继续吗？`
        }
        if (question && !window.confirm(question)) return
        setBusy(kind)
        let r
        try {
          if (kind === 'sync') {
            const done = behind > 0 && ahead === 0 ? `已从 ${branch.upstream} 拉取 ${behind} 个提交` : ahead > 0 && behind === 0 ? `已向 ${branch.upstream} 推送 ${ahead} 个提交` : `已将本地分支与 ${branch.upstream} 同步`
            r = await mutate('sync', {}, done)
          } else if (kind === 'publish') {
            r = await mutate('publishBranch', { remote: primaryRemote.name }, `已发布分支 ${branch.name} 到 ${primaryRemote.name}`)
          } else if (kind === 'push') {
            r = await mutate('push', {}, `已推送到 ${branch.upstream}`)
          } else if (kind === 'pull') {
            r = await mutate('pull', {}, `已从 ${branch.upstream} 拉取`)
          } else if (kind === 'fetch') {
            r = await mutate('fetch', {}, '已获取远程更新')
          }
        } finally { setBusy('') }
        return r
      }
      const syncing = busy === 'sync'
      return h('div', { className: 'vsg-statusbar', ref },
        h('button', { className: 'vsg-status-item vsg-status-branch', title: '切换或创建分支', 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: () => setOpen(o => !o) }, h(Icon, { name: 'source', size: 13 }), h('span', null, branch.detached ? '分离 HEAD' : branch.name || '—'), h(Icon, { name: 'chevron', size: 11 })),
        open ? h('div', { className: 'vsg-branch-menu', role: 'menu', 'aria-label': '分支与远程操作' },
          h('div', { className: 'vsg-branch-menu-head' }, h('span', null, '切换分支'), h('button', { className: 'vsg-linkbtn', disabled: busy !== '', onClick: () => setCreating(c => !c) }, creating ? '取消' : '+ 新建分支')),
          h('div', { className: 'vsg-branch-actions' },
            h('button', { className: 'vsg-branch-action', disabled: busy !== '' || !canNetwork || !primaryRemote, title: '获取远程更新（不合并、不推送）', onClick: () => runRemote('fetch') }, h(Icon, { name: 'cloudDown', size: 13 }), '获取'),
            h('button', { className: 'vsg-branch-action', disabled: busy !== '' || !canNetwork || !hasUpstream, title: hasUpstream ? `从 ${branch.upstream} 快进拉取` : '当前分支尚未设置上游', onClick: () => runRemote('pull') }, h(Icon, { name: 'arrowDown', size: 13 }), '拉取'),
            h('button', { className: 'vsg-branch-action', disabled: busy !== '' || !canNetwork || !hasUpstream, title: hasUpstream ? `推送到 ${branch.upstream}` : '当前分支尚未设置上游', onClick: () => runRemote('push') }, h(Icon, { name: 'arrowUp', size: 13 }), '推送')),
          creating ? h('div', { className: 'vsg-branch-create' }, h('input', { autoFocus: true, value: name, placeholder: '新分支名称，例如 feature/foo', 'aria-label': '新分支名称', onChange: (e) => setName(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter' && name.trim() && !busy) doSwitch(name.trim(), true) } }), h('button', { className: 'vsg-btn vsg-btn-primary vsg-btn-sm', disabled: Boolean(busy) || !name.trim(), onClick: () => doSwitch(name.trim(), true) }, '创建并切换')) : null,
          h('div', { className: 'vsg-branch-list' }, state.branches.map(b => h('button', { key: b.name, className: `vsg-branch-option ${b.current ? 'current' : ''}`, disabled: Boolean(busy) || b.current, onClick: () => doSwitch(b.name, false), title: b.subject || b.name },
            h('span', { className: 'vsg-branch-check' }, b.current ? h(Icon, { name: 'check', size: 13 }) : null), h('span', { className: 'vsg-grow vsg-ellipsis' }, b.name), h('span', { className: 'vsg-muted vsg-small' }, b.current ? '当前' : b.upstream || ''))))) : null,
        hasUpstream && canNetwork ? h('button', { className: 'vsg-status-item vsg-status-sync', title: `将更改同步到 ${branch.upstream}（先快进拉取，再推送；不会强制推送）`, disabled: busy !== '', onClick: () => runRemote('sync') },
          h(Icon, { name: 'sync', size: 12, className: syncing ? 'vsg-rotating' : '' }), h('span', null, syncing ? '正在同步…' : '同步更改'), h('span', { className: 'vsg-status-count', title: `领先 ${ahead}，落后 ${behind}` }, `${ahead}↑ ${behind}↓`)) : null,
        !hasUpstream && canNetwork && primaryRemote ? h('button', { className: 'vsg-status-item vsg-status-sync', title: `将分支 ${branch.name} 发布到 ${primaryRemote.name}`, disabled: busy !== '', onClick: () => runRemote('publish') }, busy === 'publish' ? h('span', { className: 'vsg-spinner vsg-spinner-sm vsg-spinner-onblue' }) : h(Icon, { name: 'cloudUp', size: 13 }), h('span', null, busy === 'publish' ? '正在发布…' : '发布分支')) : null,
        h('span', { className: 'vsg-status-item', title: `暂存 ${state.status.staged.length}，更改 ${state.status.unstaged.length + state.status.untracked.length + state.status.conflicted.length}` }, h(Icon, { name: 'check', size: 12 }), `${dirty} 处更改`),
        h('span', { className: 'vsg-grow' }),
        state.github ? h('span', { className: 'vsg-status-item vsg-status-muted', title: '.github 已识别' }, h(Icon, { name: 'github', size: 12 }), '.github') : null,
        h('span', { className: 'vsg-status-item vsg-status-muted', title: state.root }, state.name))
    }

    function SourceControlPanel({ cwd, active }) {
      const route = useRoute()
      const [state, setState] = useState(null)
      const [loading, setLoading] = useState(true)
      const [error, setError] = useState(null)
      const [refreshKey, setRefreshKey] = useState(0)
      const [notice, setNotice] = useState(null)
      const activeRef = useRef(active); activeRef.current = active
      const cwdRef = useRef(cwd); cwdRef.current = cwd
      const reqId = useRef(0)
      const timerRef = useRef(null)
      const [layout, setLayout] = useState({ left: 320, right: 820 })
      const dragRef = useRef(null)
      const load = useCallback(async (silent) => {
        const target = cwdRef.current
        const id = ++reqId.current
        if (!silent) setLoading(true)
        try {
          const data = await rpc('state', { cwd: target })
          if (id !== reqId.current) return
          setState(prev => {
            if (prev && prev.cwd === target && data.ok && JSON.stringify(prev) !== JSON.stringify(data)) setRefreshKey(k => k + 1)
            return data
          })
          setError(null)
        } catch (e) { if (id === reqId.current) setError(e) }
        finally { if (id === reqId.current) setLoading(false) }
      }, [])
      useEffect(() => {
        reqId.current++
        setState(null); setError(null); setLoading(true)
        if (!cwd) { setLoading(false); return }
        load(false)
        timerRef.current = setInterval(() => { if (activeRef.current && document.visibilityState === 'visible') load(true) }, 5000)
        return () => { clearInterval(timerRef.current); reqId.current++ }
      }, [cwd, load])
      useEffect(() => {
        if (!notice) return
        const t = setTimeout(() => setNotice(null), 4200)
        return () => clearTimeout(t)
      }, [notice])
      const refresh = useCallback(async () => { await load(false); setRefreshKey(k => k + 1) }, [load])
      const mutate = useCallback(async (action, payload, successMessage) => {
        try {
          const r = await rpc(action, { cwd: cwdRef.current, ...payload })
          if (!r.ok) {
            if (r.code !== 'IDENTITY_REQUIRED' && r.code !== 'IDENTITY_INVALID') setNotice({ type: 'error', text: r.error || '操作失败' })
            if (r.committed) { await load(true); setRefreshKey(k => k + 1) }
            return r
          }
          if (successMessage) setNotice({ type: 'success', text: successMessage })
          await load(true); setRefreshKey(k => k + 1)
          return r
        } catch (e) { setNotice({ type: 'error', text: messageOf(e) }); return { ok: false, error: messageOf(e) } }
      }, [load])
      const onOpen = useCallback((next) => { navigate(next); if (!activeRef.current) { try { ctx.layout?.selectPanel?.(PANEL_ID) } catch { /* host without selectPanel */ } } }, [])
      const openPanel = useCallback(() => { try { ctx.layout?.selectPanel?.(PANEL_ID) } catch { /* host without selectPanel */ } }, [])
      const startDrag = (which) => (e) => {
        e.preventDefault()
        const startX = e.clientX
        const start = { ...layout }
        dragRef.current = { which, startX, start }
        const move = (ev) => {
          const d = dragRef.current
          if (!d) return
          const dx = ev.clientX - d.startX
          if (d.which === 'left') setLayout(l => ({ ...l, left: Math.max(248, Math.min(480, d.start.left + dx)), right: Math.max(360, d.start.right - dx) }))
          else setLayout(l => ({ ...l, right: Math.max(300, Math.min(1200, d.start.right - dx)) }))
        }
        const up = () => { dragRef.current = null; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); document.body.classList.remove('vsg-resizing') }
        document.body.classList.add('vsg-resizing')
        window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
      }
      return h('div', { className: 'vsg-root' },
        !active ? null : notice ? h('div', { className: `vsg-toast vsg-toast-${notice.type}`, role: 'status' }, h(Icon, { name: notice.type === 'success' ? 'check' : notice.type === 'warn' ? 'warn' : 'warn', size: 15 }), h('span', null, notice.text), h('button', { className: 'vsg-iconbtn', 'aria-label': '关闭通知', onClick: () => setNotice(null) }, h(Icon, { name: 'close', size: 13 }))) : null,
        h('div', { className: 'vsg-body' },
          h('aside', { className: 'vsg-sidebar', style: { width: layout.left } }, h(SCMView, { cwd, active, state, loading, error: error ? messageOf(error) : null, route, refresh, mutate, setNotice, onOpenPanel: openPanel }), h('div', { className: 'vsg-sash', title: '拖动调整侧栏宽度', onMouseDown: startDrag('left') })),
          h('main', { className: 'vsg-mainarea' },
            state?.ok ? h(WorkspaceSafe, { state, route, refreshKey, mutate, onOpen, widths: { left: layout.right, right: layout.right } }) : loading ? h('div', { className: 'vsg-center-fill' }, h(Spinner, { label: '正在打开工作区…' })) : h(EmptyState, { icon: 'source', title: error ? '无法加载源代码管理' : state?.code === 'NOT_REPO' ? '当前工作区不是 Git 仓库' : '没有可打开的工作区', action: h('button', { className: 'vsg-btn vsg-btn-primary', onClick: refresh }, h(Icon, { name: 'refresh', size: 14 }), '重新检测') }, error ? messageOf(error) : state?.error || cwd || '请从会话列表中选择一个工作区。')),
            h('div', { className: 'vsg-sash vsg-sash-h', title: '拖动调整高度', onMouseDown: startDrag('right') })),
        h(BranchBar, { state, mutate, setNotice }))
    }

    function SidebarGitHubIcon({ size = 20, active = false }) {
      const color = active ? 'var(--dsw-alias-brand-primary, #3794ff)' : 'var(--dsw-alias-label-secondary, #9da5b4)'
      return h('span', { className: 'vsg-act-icon', style: { color, width: size + 4, height: size + 4 }, title: '源代码管理' }, h(Icon, { name: 'github', size }))
    }
    function mainSessionId(ctx, sessionsState, currentKey) {
      const byId = sessionsState?.byId || {}
      if (currentKey && byId[currentKey]) return currentKey
      const ids = sessionsState?.ids || Object.keys(byId)
      return ids.find(id => (byId[id]?.retainedBy?.mainView || 0) > 0 && byId[id]?.cwd) || ids.find(id => byId[id]?.cwd) || null
    }
    function directoryOf(sessionsState, id) {
      if (!id) return null
      const env = sessionsState?.projectionsBySession?.[id]?.values || sessionsState?.projectionsBySession?.[id] || sessionsState?.byId?.[id]?.projectionValues || {}
      return env.workingDirectory || env.cwd || sessionsState?.byId?.[id]?.cwd || null
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        try {
          if (typeof document !== 'undefined') {
            const old = document.getElementById('rq-feng-git-workbench-style')
            if (old) old.remove()
            const style = document.createElement('style')
            style.id = 'rq-feng-git-workbench-style'
            style.textContent = STYLES
            document.head.appendChild(style)
            if (typeof ctx.effect === 'function') ctx.effect(() => () => { try { style.remove() } catch { /* ignore */ } }, 'rq-feng-git-workbench: styles')
          }
          ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
            name: 'sidebar.panellist', id: PANEL_ID, order: 18, label: '源代码管理',
          }, SidebarGitHubIcon))
          ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, function Main(props) {
            const sessionsState = props.useSessions ? props.useSessions(s => s) : null
            const [currentKey, setCurrentKey] = useState(() => { try { return ctx.uiSession?.current?.value?.key || null } catch { return null } })
            useEffect(() => {
              let source
              try { source = ctx.get ? ctx.get('uiSession')?.current : ctx.uiSession?.current } catch { source = null }
              if (!source) return
              const read = () => { try { const next = source.getSnapshot ? source.getSnapshot() : source.value; setCurrentKey(next?.key || null) } catch { /* ignore */ } }
              read()
              let off
              try { off = source.subscribe ? source.subscribe(read) : null } catch { off = null }
              return () => { if (typeof off === 'function') off() }
            }, [])
            const id = mainSessionId(ctx, sessionsState, currentKey)
            const cwd = directoryOf(sessionsState, id)
            return h(SourceControlPanel, { cwd, active: true })
          }))
        } catch (error) {
          try { console.error('[rq-feng-git-workbench] client registration failed', error) } catch { /* ignore */ }
        }
      },
    }
  },
})
