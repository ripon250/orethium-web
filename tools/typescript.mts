// Rebuild or compare the checked-in browser, client and SDK modules.
// Targets are always relative to this checkout. Never execute a compiled file.
import { existsSync, lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'typescript');
const folders = ['client', 'sdk', 'web', 'wallets', 'miners', 'pool'];
const external = new Set(['web/crypto.js','web/agility-crypto.js','web/safe-crypto.js','web/icons.js',
  'web/pow-worker.js','sdk/light10.test.mjs']);
const pathFor = (name:string) => join(root, name);
export function project(directory:string,file='tsconfig.json') {
  const config = ts.getParsedCommandLineOfConfigFile(join(directory,file), {}, {
    ...ts.sys, onUnRecoverableConfigFileDiagnostic(diagnostic) {
      throw Error(ts.flattenDiagnosticMessageText(diagnostic.messageText,'\n'));
    },
  });
  if (!config) throw Error('Missing TypeScript configuration');
  const program = ts.createProgram(config.fileNames,config.options);
  const diagnostics = [...config.errors, ...ts.getPreEmitDiagnostics(program)];
  if (diagnostics.length) throw Error(ts.formatDiagnostics(diagnostics, {
    getCanonicalFileName: name => name, getCurrentDirectory: () => root, getNewLine: () => '\n',
  }));
  return config.fileNames.length;
}
function canonical(text:string) {
  return ts.transpileModule(text, { compilerOptions:{
    target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,
    verbatimModuleSyntax:true,removeComments:true,
  }}).outputText;
}
export function generate(input:string,name:string) {
  // Native type stripping leaves padding to preserve column numbers. Compact
  // only that padding, retaining comments, templates, line endings and strings.
  const stripped = stripTypeScriptTypes(input);
  if (stripped.length!==input.length) throw Error('Unsupported type erasure in '+name);
  const lines=input.split('\n');
  const result=stripped.split('\n').flatMap((line,i)=>{
    const original=lines[i];
    if(line===original)return [line];
    if(!line.trim())return [];
    const text=line.replace(/ +/g,(space,offset)=>{
      const before=original.slice(offset,offset+space.length);
      if(before===space)return space;
      const left=before.length-before.trimStart().length;
      const right=before.length-before.trimEnd().length;
      return ' '.repeat((/^(?:as|satisfies) /.test(before.trimStart())?0:left)+right);
    });
    return [text];
  }).join('\n');
  // A spacing change must never combine tokens or change executable syntax.
  // Compare with the TypeScript compiler before accepting any output.
  if (canonical(result)!==canonical(input)) throw Error('TypeScript emit mismatch in '+name);
  return result;
}
export function checkTypeScript(write=false) {
  const web = project(source);
  const strict = project(source,'strict.json');
  const sdk = project(join(source,'sdk'));
  const pending=new Map<string,string>();
  const outputs=new Set<string>();
  for (const dir of folders) {
    if (![join(source,dir),pathFor(dir)].every(path=>lstatSync(path).isDirectory()))
      throw Error('Expected ordinary module directories');
    for (const file of readdirSync(join(source,dir)).sort()) {
      if (!/^[a-z0-9-]+\.m?ts$/.test(file)) continue;
      const name=dir+'/'+file;
      const target=name.replace(/ts$/,'js');
      const from=join(source,name);
      if (external.has(target)||!lstatSync(from).isFile()) throw Error('Invalid source '+name);
      const result=generate(readFileSync(from,'utf8'),name);
      outputs.add(target);
      const out=pathFor(target);
      if (existsSync(out)&&!lstatSync(out).isFile()) throw Error('Invalid output '+target);
      if (!existsSync(out)||readFileSync(out,'utf8')!==result) pending.set(target,result);
    }
    for (const file of readdirSync(pathFor(dir))) {
      const name=dir+'/'+file;
      if (file.endsWith(dir==='sdk'?'.mjs':'.js')&&!external.has(name)&&!outputs.has(name)) throw Error('Missing TypeScript source for '+name);
    }
  }
  if (!write && pending.size)
    throw Error('Run npm run build:typescript to refresh '+[...pending.keys()].join(', '));
  for(const [target,js] of pending) writeFileSync(pathFor(target),js,'utf8');
  return {web,sdk,strict,outputs:outputs.size,updated:pending.size};
}
export function runTypeScript() {
  if(process.argv.length>3||(process.argv[2]!==undefined&&process.argv[2]!=='--write'))
    throw Error('Usage: node tools/typescript.mjs [--write]');
  console.log('TypeScript',ts.version,checkTypeScript(process.argv[2]==='--write'));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)runTypeScript();
