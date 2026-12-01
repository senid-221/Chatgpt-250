import type { WorkspaceFile } from '@/lib/types';

export interface WorkspaceDiagnostic {
  severity: 'error' | 'warning' | 'info';
  code: string;
  file: string;
  message: string;
  suggestion: string;
}

export interface WorkspaceCommandResult {
  command: string;
  exitCode: number;
  output: string[];
  diagnostics: WorkspaceDiagnostic[];
  dependencies: { declared: string[]; detected: string[]; missing: string[] };
}

const BUILT_INS = new Set(['assert','buffer','crypto','events','fs','http','https','path','os','process','stream','url','util','zlib','worker_threads','child_process']);
const packageName = (specifier: string) => specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];

function dependencyReport(files: WorkspaceFile[]) {
  const manifest = files.find((file) => file.path === 'package.json');
  let declared: string[] = [];
  const diagnostics: WorkspaceDiagnostic[] = [];
  if (manifest) {
    try {
      const parsed = JSON.parse(manifest.content) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
      declared = [...new Set([...Object.keys(parsed.dependencies || {}), ...Object.keys(parsed.devDependencies || {})])].sort();
    } catch {
      diagnostics.push({ severity: 'error', code: 'INVALID_PACKAGE_JSON', file: manifest.path, message: 'package.json is not valid JSON.', suggestion: 'Fix the JSON syntax before installing dependencies or building.' });
    }
  }
  const found = new Set<string>();
  const sourceFiles = files.filter((file) => /\.(?:[cm]?js|jsx|ts|tsx|mjs|cjs)$/i.test(file.path));
  const pattern = /(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const file of sourceFiles) {
    for (const match of file.content.matchAll(pattern)) {
      const specifier = match[1] || match[2] || match[3] || '';
      if (!specifier || specifier.startsWith('.') || specifier.startsWith('@/') || specifier.startsWith('~/') || specifier.startsWith('node:')) continue;
      const name = packageName(specifier);
      if (!BUILT_INS.has(name)) found.add(name);
    }
  }
  const detected = [...found].sort();
  const missing = detected.filter((name) => !declared.includes(name));
  for (const name of missing) diagnostics.push({ severity: 'error', code: 'MISSING_DEPENDENCY', file: 'package.json', message: `Imported package "${name}" is not declared in dependencies.`, suggestion: `Add "${name}" to dependencies in package.json, then install it in your deployment environment.` });
  return { declared, detected, missing, diagnostics };
}

function inspectProject(files: WorkspaceFile[]) {
  const diagnostics: WorkspaceDiagnostic[] = [];
  const names = new Set(files.map((file) => file.path));
  const html = files.find((file) => /(^|\/)index\.html?$/i.test(file.path)) || files.find((file) => /\.html?$/i.test(file.path));
  if (!html) diagnostics.push({ severity: 'error', code: 'MISSING_HTML_ENTRY', file: 'index.html', message: 'No HTML entry file was found.', suggestion: 'Create index.html or another .html file to render a website preview.' });
  const deps = dependencyReport(files);
  diagnostics.push(...deps.diagnostics);
  for (const file of files) {
    if (/\.(?:js|jsx|ts|tsx|mjs|cjs)$/i.test(file.path)) {
      const opens = (file.content.match(/[({[]/g) || []).length;
      const closes = (file.content.match(/[)}\]]/g) || []).length;
      if (opens !== closes) diagnostics.push({ severity: 'warning', code: 'DELIMITER_COUNT', file: file.path, message: 'Opening and closing bracket counts differ; this may indicate a syntax error.', suggestion: 'Review braces, parentheses and square brackets. This is a heuristic, not a compiler result.' });
    }
    const importPattern = /(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    for (const match of file.content.matchAll(importPattern)) {
      const specifier = match[1] || match[2] || '';
      if (!specifier.startsWith('.')) continue;
      const base = file.path.split('/').slice(0, -1).join('/');
      const candidate = (base ? base + '/' : '') + specifier.replace(/^\.\//, '');
      const candidates = [candidate, candidate + '.js', candidate + '.ts', candidate + '.tsx', candidate + '.jsx', candidate + '/index.js', candidate + '/index.ts', candidate + '/index.tsx'];
      if (!candidates.some((path) => names.has(path))) diagnostics.push({ severity: 'warning', code: 'UNRESOLVED_LOCAL_IMPORT', file: file.path, message: `Local import "${specifier}" does not match a workspace file.`, suggestion: 'Check the import path and file extension, or add the missing file to this workspace.' });
    }
  }
  return { diagnostics, dependencies: deps };
}

export function runWorkspaceCommand(commandText: string, files: WorkspaceFile[], previewPath: string): WorkspaceCommandResult {
  const command = commandText.trim().replace(/\s+/g, ' ');
  const [name, ...args] = command.split(' ');
  const diagnostics = inspectProject(files);
  const dependencies = { declared: diagnostics.dependencies.declared, detected: diagnostics.dependencies.detected, missing: diagnostics.dependencies.missing };
  const finish = (output: string[], selectedDiagnostics = diagnostics.diagnostics, exitCode = 0): WorkspaceCommandResult => ({ command, exitCode, output, diagnostics: selectedDiagnostics, dependencies });
  switch ((name || '').toLowerCase()) {
    case 'help':
      return finish(['Supported commands:', '  help                 Show this help', '  ls [folder]          List workspace files', '  tree                 Show the project file tree', '  cat <file>           Print a text file', '  deps                 Detect imports and declared dependencies', '  check                Run static project diagnostics', '  build                Run build preflight (not a real compiler/build)', '  preview              Show the sandboxed preview URL', 'Arbitrary shell commands, package installation and network access are disabled.']);
    case 'ls': {
      const folder = args[0]?.replace(/\/$/, '');
      const listed = files.filter((file) => !folder || file.path.startsWith(folder + '/') || file.path === folder);
      return finish(listed.length ? listed.map((file) => file.path) : ['No files found.']);
    }
    case 'tree':
      return finish(['Project files:', ...files.map((file) => '  ' + file.path)]);
    case 'cat': {
      const path = args.join(' ');
      const file = files.find((item) => item.path === path);
      if (!file) return finish([`File not found: ${path || '(missing path)'}`], [], 1);
      return finish([file.content.slice(0, 12000), ...(file.content.length > 12000 ? ['[Output truncated at 12,000 characters.]'] : [])], []);
    }
    case 'deps':
      return finish([
        `Declared dependencies (${dependencies.declared.length}): ${dependencies.declared.join(', ') || 'none'}`,
        `Detected imports (${dependencies.detected.length}): ${dependencies.detected.join(', ') || 'none'}`,
        `Missing declarations (${dependencies.missing.length}): ${dependencies.missing.join(', ') || 'none'}`,
      ], diagnostics.dependencies.diagnostics, dependencies.missing.length ? 1 : 0);
    case 'check':
    case 'build': {
      const errors = diagnostics.diagnostics.filter((item) => item.severity === 'error').length;
      const warnings = diagnostics.diagnostics.filter((item) => item.severity === 'warning').length;
      const label = name.toLowerCase() === 'build' ? 'Build preflight' : 'Static diagnostics';
      return finish([
        `${label}: ${errors} error(s), ${warnings} warning(s).`,
        name.toLowerCase() === 'build' ? 'Note: this workspace runner does not execute Next.js, TypeScript or bundler builds.' : 'Static checks only; no code was executed.',
        ...diagnostics.diagnostics.map((item) => `[${item.severity.toUpperCase()}] ${item.file} · ${item.code}: ${item.message} Fix: ${item.suggestion}`),
        ...(diagnostics.diagnostics.length ? [] : ['No issues found by the available static checks.']),
      ], diagnostics.diagnostics, errors ? 1 : 0);
    }
    case 'preview':
      return finish([`Sandboxed project preview: ${previewPath}`, 'The editor preview updates from the current unsaved workspace. The shareable preview page uses the last saved version.']);
    case '':
      return finish(['Type "help" to see available commands.']);
    default:
      return finish([`Command not allowed: ${name}`, 'Only built-in workspace commands are supported. Type "help" for the list.'], [], 127);
  }
}
