export default {
  worker: {
    name: 'starlight-edge-receipts',
    entrypoint: './worker.mjs',
    compatibilityDate: '2026-11-01',
    compatibilityFlags: ['nodejs_compat'],
  },
}
