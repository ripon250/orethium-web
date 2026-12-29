// Compatibility entry point for published build commands.
import { runTypeScript } from './typescript.mts';
export { checkTypeScript, generate, project } from './typescript.mts';
if (import.meta.main) runTypeScript();
