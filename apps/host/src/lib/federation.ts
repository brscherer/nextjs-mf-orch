import { init, loadRemote } from '@module-federation/enhanced/runtime';

let initialized = false;

export async function ensureFederationInitialized() {
  if (initialized) return;

  init({
    name: 'host',
    remotes: [
      {
        name: 'checkout',
        entry: 'http://localhost:3001/_next/static/chunks/remoteEntry.js',
      },
      {
        name: 'dashboard',
        entry: 'http://localhost:3002/_next/static/chunks/remoteEntry.js',
      },
    ],
  });

  initialized = true;
}

export async function loadRemoteModule(remote: string, module: string) {
  await ensureFederationInitialized();
  return loadRemote<Record<string, unknown>>(`${remote}/${module}`);
}
