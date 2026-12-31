// 页面取数与联调手册共用此清单。
export const deps = {
  home: 'clubs devices trend matches refunds users players videos retention corrections logs',
  clubs: 'clubs devices users orders logs',
  users:
    'users clubs orders players matches videos feedback logs purchases refunds invites corrections retention',
  devices: 'clubs devices logs',
  feedback: 'users clubs matches players feedback categories videos retention logs corrections',
  operations:
    'clubs devices users orders reports alerts notifications diagnostics services logs matches players videos corrections retention',
  rules: 'rules',
  matches: 'matches players clubs videos corrections retention logs',
  videos: 'matches players clubs videos retention',
  players: 'players rivals annual clubs logs',
  content: 'clubs notices logs',
  ads: 'ads clubs devices deliveries logs',
  trade: 'clubs packages purchases refunds shares users players logs',
  social: 'clubs users players invites venues complaints logs',
}
export const commonReads = ['activations', 'feedback']
export const readsFor = (group) => [...new Set([...deps[group].split(' '), ...commonReads])]
