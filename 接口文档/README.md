# 创宏 S8 平台管理后台联调手册

**契约版本 1.1.0　·　共 92 个接口**

这份拟定契约对应 [Vue 前端](../platform-admin/README.md)。当前没有生产服务地址、凭证或服务端接口定义，示例均来自本地演示数据。联调前请双方先确认会话、字段、并发校验、支付及设备回执的约定。可直接将 [OpenAPI 3.0.3 文件](openapi.json) 导入 Apifox、Postman 或 Swagger Editor。各章路径相对于 `/api/platform/v1`，请求示例已包含该前缀。

[打开离线检索页](index.html)　·　支持按名称、路径和字段搜索，可复制请求及响应示例。

- [账号与总览](00-账号与总览.md) · 3 个接口
- [球房与订单](01-球房与订单.md) · 8 个接口
- [用户管理](02-用户管理.md) · 7 个接口
- [设备管理](03-设备管理.md) · 7 个接口
- [纠错与复核](04-纠错与复核.md) · 6 个接口
- [巡检与运维](05-巡检与运维.md) · 14 个接口
- [斯诺克规则](06-斯诺克规则.md) · 2 个接口
- [对局与录像](07-对局与录像.md) · 6 个接口
- [球员数据](08-球员数据.md) · 6 个接口
- [内容与广告](09-内容与广告.md) · 11 个接口
- [权益与交易](10-权益与交易.md) · 13 个接口
- [球友约球](11-球友约球.md) · 9 个接口

## 切换联调环境

1. 从仓库根目录执行 `cd platform-admin`，在该目录复制 `.env.example` 为 `.env.local`。将 `VITE_DATA_MODE` 设为 `http`，将 `VITE_API_BASE` 设为实际前缀。推荐同源 `/api/platform/v1`。将 `VITE_LOGIN_URL` 指向登录服务的前端入口，由该服务负责登录后的返回。
2. 在 `platform-admin` 内运行 `npm ci` 和 `npm run dev`。同源联调可以用 `ADMIN_PROXY=https://api.example.com npm run dev` 将 `/api` 代理到指定主机，路径保持不变。域名仅作示意。Vite 环境变量会进入浏览器，请勿写入密钥。
3. 在浏览器网络面板确认 `GET /session` 返回当前管理员。随后核对 `GET /clubs?page=1&size=200` 和 `GET /orders?page=1&size=200`，再联调写操作。HTTP 模式发生错误会直接报错，不会改用演示库。
4. 打包使用 `npm run build`。`mock` 模式只供本机演示，每个浏览器单独保存样例。切换到 HTTP 模式不会上传演示数据。

<a id="common"></a>
## 通用请求头与约束

| 项目 | 格式与处理 |
| --- | --- |
| 登录态 | 拟使用服务端会话 Cookie `s8_session`，前端 fetch 携带 `credentials: include`。生产由登录服务设置 HttpOnly、Secure 及合适的 SameSite，并在服务端校验来源、权限和数据范围。跨域时服务端须按实际来源允许凭证、请求方法和自定义请求头。 |
| 请求格式 | `Accept: application/json`，JSON 写入使用 `Content-Type: application/json`，上传使用 multipart/form-data。没有业务字段的 POST 仍发 `{}`。 |
| GET 列表 | `page` 从 1 起，`size` 为 1–200 的整数，两项必传。返回 `data.items` 与 `data.total`。列表应按稳定顺序、含唯一键排序，按页面授权范围返回。当前客户端按资源每次取 200 条直到总数，页面搜索、筛选、每页 10 条和 CSV 导出在前端进行。大数据量上线前应改为服务端搜索、分页和导出。 |
| GET 详情 | 除独立的会话和盒贴读取外，详情以各资源列表返回的完整记录按 ID 关联。详情弹窗、导出和汇总不另设重复接口。列表严禁返回激活码或未授权的内部依据。 |
| 写入 | 新增使用 POST。编辑使用 PUT，提交文档列出的完整可写字段，不带只读字段。业务动作使用 POST。路径 `{id}` 为记录主键，经 encodeURIComponent 编码一次。 |
| 并发 | 对带 `{id}` 的写入，`If-Match: "1"` 表示读取时 version 为 1。服务端校验版本，成功递增，冲突返回 412。新增、支付、设备分配等涉及多条数据，服务端须原子核验最新状态并更新关联记录的版本。客户端成功后重读本页依赖资源。 |
| 防重复 | 非 GET 带 `Idempotency-Key`，值为 UUID。服务端按管理员和请求指纹去重。客户端写入时禁用重复提交，不自动重试。网络超时请先查结果，重放同一请求需复用原键，不同操作应使用新键。 |
| 时间 | 日期 `YYYY-MM-DD`，时间 `HH:mm`，事件时间 `YYYY-MM-DD HH:mm:ss`，预约和下架 `YYYY-MM-DD HH:mm`。业务日期统一按北京时间。日期和时间控件填写北京时间原值，接口内不加 UTC 后缀。 |
| 数值 | 金额统一为人民币分整数，展示除 100。比例按万分比整数，100 表示 1%，10000 表示 100%。null 表示未设置，0 是有效值。整数须处于 JS 安全整数范围内。 |
| 空值 | 约定中列出的字段必须存在，只有标记 null 的字段允许 null。文本无值按说明发空串，无记录发空数组，不发字符串 "null"。中文枚举区分原文，包括空串。所有用户文本按纯文本显示。 |
| 超时与同步 | 常规请求超时 20 秒，素材上传 90 秒。前台页面每 30 秒读取当前模块数据，也可点右上角刷新。未提交表单保留原版本号。 |

## 统一响应

| 字段 | 类型 | 必返 | 说明 |
| --- | --- | --- | --- |
| code | integer | 是 | 0 成功，其他为业务错误码 |
| message | string | 是 | 可展示的提示，不含堆栈、令牌和敏感数据 |
| requestId | string | 是 | 请求追踪号，联调时请连同时间、路径和 HTTP 状态一起提供 |
| data | object 或 null | 是 | 成功时为列表、实体或写入回执，失败固定为 null |

成功须同时满足 HTTP 200 和 code 为 0。写操作回执的 id 用来定位结果，金额和状态取重新查询结果。上传另返 url、mime、fileName。

```json
{
  "code": 41201,
  "message": "记录版本已变化，请刷新后重试",
  "requestId": "req-20261231001",
  "data": null
}
```

| HTTP | 业务码示例 | 前端处理建议 |
| --- | --- | --- |
| 400 / 422 | 40001 / 42201 | 保留表单，核对类型、日期、必填和枚举 |
| 401 | 40101 | 清空前端会话，重新登录 |
| 403 | 40301 | 检查账号权限及球房范围 |
| 404 | 40401 | 核对记录是否存在 |
| 409 / 412 | 40901 / 41201 | 刷新记录并重新打开表单，避免旧值覆盖新值 |
| 413 | 41301 | 更换不超过 50 MiB 的图片或视频 |
| 429 / 500 | 42901 / 50001 | 稍后重试查询，写操作先按流水核验 |

## 页面和查询接口

下表按当前路由首次加载的 GET 资源列出，省略公共前缀和分页参数。同模块会预载相邻页的关联数据。登录先读 `/session`，所有页面均加载反馈与激活提醒，打开提醒另查 `/clubs` 和 `/devices`。详情按记录 ID 读取，盒贴另需 `GET /devices/{id}/label`。查写操作时用下方接口索引中的操作名检索。

| 页面 | 地址 | GET 列表 |
| --- | --- | --- |
| 平台总览 · 工作台 | `#/0-0` | `/clubs`、`/devices`、`/trend`、`/matches`、`/refunds`、`/users`、`/players`、`/videos`、`/retention`、`/corrections`、`/logs`、`/activations`、`/feedback` |
| 纠错与复核 · 用户反馈 | `#/14-0` | `/users`、`/clubs`、`/matches`、`/players`、`/feedback`、`/categories`、`/videos`、`/retention`、`/logs`、`/corrections`、`/activations` |
| 纠错与复核 · 纠错项配置 | `#/14-1` | `/users`、`/clubs`、`/matches`、`/players`、`/feedback`、`/categories`、`/videos`、`/retention`、`/logs`、`/corrections`、`/activations` |
| 球房与用户 · 球房管理 | `#/1-0`、`#/1-0/:id` | `/clubs`、`/devices`、`/users`、`/orders`、`/logs`、`/activations`、`/feedback` |
| 球房与用户 · 用户管理 | `#/1-2` | `/users`、`/clubs`、`/orders`、`/players`、`/matches`、`/videos`、`/feedback`、`/logs`、`/purchases`、`/refunds`、`/invites`、`/corrections`、`/retention`、`/activations` |
| 设备管理 · 设备管理 | `#/2-0` | `/clubs`、`/devices`、`/logs`、`/activations`、`/feedback` |
| 巡检与运维 · 设备巡检 | `#/15-0` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 巡检与运维 · 异常告警 | `#/15-1` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 巡检与运维 · 服务监控 | `#/10-0` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 巡检与运维 · 检测报表 | `#/10-1` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 巡检与运维 · 通知设置 | `#/10-2` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 巡检与运维 · 日志诊断 | `#/10-3` | `/clubs`、`/devices`、`/users`、`/orders`、`/reports`、`/alerts`、`/notifications`、`/diagnostics`、`/services`、`/logs`、`/matches`、`/players`、`/videos`、`/corrections`、`/retention`、`/activations`、`/feedback` |
| 斯诺克规则 · 规则配置 | `#/3-0` | `/rules`、`/activations`、`/feedback` |
| 对局数据 · 场局与击球事件 | `#/4-0` | `/matches`、`/players`、`/clubs`、`/videos`、`/corrections`、`/retention`、`/logs`、`/activations`、`/feedback` |
| 对局数据 · 更正与复核记录 | `#/4-4` | `/matches`、`/players`、`/clubs`、`/videos`、`/corrections`、`/retention`、`/logs`、`/activations`、`/feedback` |
| 录像服务 · 录像服务 | `#/5-0` | `/matches`、`/players`、`/clubs`、`/videos`、`/retention`、`/activations`、`/feedback` |
| 球员数据 · 个人档案汇总 | `#/6-0` | `/players`、`/rivals`、`/annual`、`/clubs`、`/logs`、`/activations`、`/feedback` |
| 球员数据 · 战绩与交手统计 | `#/6-1` | `/players`、`/rivals`、`/annual`、`/clubs`、`/logs`、`/activations`、`/feedback` |
| 球员数据 · 年度报告生成 | `#/6-3` | `/players`、`/rivals`、`/annual`、`/clubs`、`/logs`、`/activations`、`/feedback` |
| 内容与运营 · 系统公告 | `#/7-2` | `/clubs`、`/notices`、`/logs`、`/activations`、`/feedback` |
| 电视广告 · 广告管理 | `#/8-0` | `/ads`、`/clubs`、`/devices`、`/deliveries`、`/logs`、`/activations`、`/feedback` |
| 电视广告 · 电视端同步状态 | `#/8-1` | `/ads`、`/clubs`、`/devices`、`/deliveries`、`/logs`、`/activations`、`/feedback` |
| 权益与交易 · 套餐商品 | `#/11-0` | `/clubs`、`/packages`、`/purchases`、`/refunds`、`/shares`、`/users`、`/players`、`/logs`、`/activations`、`/feedback` |
| 权益与交易 · 订单与支付 | `#/11-3` | `/clubs`、`/packages`、`/purchases`、`/refunds`、`/shares`、`/users`、`/players`、`/logs`、`/activations`、`/feedback` |
| 权益与交易 · 退款处理 | `#/11-4` | `/clubs`、`/packages`、`/purchases`、`/refunds`、`/shares`、`/users`、`/players`、`/logs`、`/activations`、`/feedback` |
| 权益与交易 · 球房分润与对账 | `#/11-5` | `/clubs`、`/packages`、`/purchases`、`/refunds`、`/shares`、`/users`、`/players`、`/logs`、`/activations`、`/feedback` |
| 球友约球 · 球房展示与查找 | `#/12-0` | `/clubs`、`/users`、`/players`、`/invites`、`/venues`、`/complaints`、`/logs`、`/activations`、`/feedback` |
| 球友约球 · 约球信息 | `#/12-1` | `/clubs`、`/users`、`/players`、`/invites`、`/venues`、`/complaints`、`/logs`、`/activations`、`/feedback` |
| 球友约球 · 约球反馈处理 | `#/12-2` | `/clubs`、`/users`、`/players`、`/invites`、`/venues`、`/complaints`、`/logs`、`/activations`、`/feedback` |

## 示例数据与状态

每个接口示例独立，版本号和记录 ID 以实际查询为准。不要将整份手册按顺序直接提交。示例中恢复服务需要先模拟离线，撤销授权需要当前用户已是该球房管理员，已读需要存在激活提醒，对账先完成异议回复。前端的演示处理不会向实体主机、小程序、电视端或支付渠道发送任何请求。

- **纠错项**　创建、编辑均传 `status`。编辑和单独停用均须保留至少一个已启用项。历史反馈保留提交时的分类、比分和原始判定。
- **复检**　`POST /reports/{id}/recheck` 同时传 `result` 和 `note`。仍有异常只记录处理过程，全部正常才消除本代次的检测告警，离线提示单独处理。新设备没有巡检上报时计入待巡检。
- **收款时间**　`payments[].paidAt` 为北京时间。历史仅有日期则传空串并显示 `date`。付款消息按订单归属去重。用户切换订单时即使其他订单发生收款也保留当前选择。
- **播放与记录**　反馈提交时的 `matchUrl` 和 `shotClips` 用于核实原始记录。对局页按 `matchId` 查询录像和更正结果，展示可查到的杆次。录像生成中、失败、已清理时不使用其他杆次的文件代替。
- **版本变更**　1.1 增补反馈快照、收款时间、盒贴状态与 12 位手输码、巡检基线、复检结果、同步动作、纠错项启用状态和异议回复时间。启停、发布、核对和对账的说明未填写时传空串。接口调用方与服务端需同步更新。

## 联调验收路径

- **建档与设备**　新建球房必须附管理员，未建单禁止分配。一次下单 10 台，分配 3 台，待分配为 7 台。停用设备不释放名额，移出已激活设备须确认。设备管理不提供独立的设备订单入口。设备的停用状态和激活状态互相独立，停用不清空激活时间。移出时立即作废旧码，重新分配后须重新签发。
- **订单与付款**　销售人员手填，起租日即销售日期。购买 3 台，单台押金 3000 元，单台月租 380 元，月付 24 期。请求传 quantity=3、deposit=900000、price=114000。首日到期 1014000 分，整单 3636000 分。季付、年付分别覆盖 3、12 个月，尾期按剩余月数计。1 月 31 日起租，2 月取月末，3 月恢复 31 日。
- **自动收款**　小程序支付成功后由服务端按 receipt 唯一入账，追加 orders.payments 并递增 version。后台无写收款接口。先抵押金，再顺序抵各期。到期未收包含今日，逾期仅统计今天之前。未来账期不得加进当前应收。不同订单即使日期相同也分开列示。样例 EQ1007 当日欠款 68000 分，EQ1006 当前已付，下期 128000 分。模拟外部回执后应分别查验本单流水与球房汇总。
- **授权与激活**　小程序端成功激活后由服务同步 devices.activatedAt、operator 及 activations。后台按编号查看。真实扫码核销、登录授权、限制执行和通知由对应服务完成。
- **交易与退款**　只允许核对待核对订单。退款成功后 purchases.status 变为已退款，用户已确认消费扣除该单。对账前回复异议，调整本期不覆盖默认比例。已核对不能改比例，登记结算不会触发转账。
- **权限与隐私**　手机号仅供有权限的管理员编辑或匹配，列表和导出脱敏。备注及复核依据不进入客户通知。盒贴单独读取，不进入列表、导出和日志。

文档由 `platform-admin/scripts/docs.mjs` 生成。修改接口请先修改 `src/api/contract.js` 和联调说明源文件，再运行 `npm run docs`。该命令校验 OpenAPI 结构和请求响应示例，并覆盖此目录内同名的生成文件。

## 接口索引

| 功能 | 方法和路径 | 前端操作名 |
| --- | --- | --- |
| [查询对局趋势](00-账号与总览.md#trend) | `GET /trend` | `trend` |
| [查询球房](01-球房与订单.md#clubs) | `GET /clubs` | `clubs` |
| [查询设备订单](01-球房与订单.md#orders) | `GET /orders` | `orders` |
| [查询平台用户](02-用户管理.md#users) | `GET /users` | `users` |
| [查询操作日志](02-用户管理.md#logs) | `GET /logs` | `logs` |
| [查询设备台账](03-设备管理.md#devices) | `GET /devices` | `devices` |
| [查询激活提醒](03-设备管理.md#activations) | `GET /activations` | `activations` |
| [查询用户反馈](04-纠错与复核.md#feedback) | `GET /feedback` | `feedback` |
| [查询纠错项配置](04-纠错与复核.md#categories) | `GET /categories` | `categories` |
| [查询检测报表](05-巡检与运维.md#reports) | `GET /reports` | `reports` |
| [查询异常告警](05-巡检与运维.md#alerts) | `GET /alerts` | `alerts` |
| [查询服务监控](05-巡检与运维.md#services) | `GET /services` | `services` |
| [查询通知设置](05-巡检与运维.md#notifications) | `GET /notifications` | `notifications` |
| [查询日志诊断](05-巡检与运维.md#diagnostics) | `GET /diagnostics` | `diagnostics` |
| [查询规则配置](06-斯诺克规则.md#rules) | `GET /rules` | `rules` |
| [查询对局场次](07-对局与录像.md#matches) | `GET /matches` | `matches` |
| [查询更正与复核记录](07-对局与录像.md#corrections) | `GET /corrections` | `corrections` |
| [查询录像](07-对局与录像.md#videos) | `GET /videos` | `videos` |
| [查询清理周期](07-对局与录像.md#retention) | `GET /retention` | `retention` |
| [查询球员档案](08-球员数据.md#players) | `GET /players` | `players` |
| [查询交手统计](08-球员数据.md#rivals) | `GET /rivals` | `rivals` |
| [查询年度报告](08-球员数据.md#annual) | `GET /annual` | `annual` |
| [查询系统公告](09-内容与广告.md#notices) | `GET /notices` | `notices` |
| [查询电视广告](09-内容与广告.md#ads) | `GET /ads` | `ads` |
| [查询电视端同步](09-内容与广告.md#deliveries) | `GET /deliveries` | `deliveries` |
| [查询套餐商品](10-权益与交易.md#packages) | `GET /packages` | `packages` |
| [查询套餐订单](10-权益与交易.md#purchases) | `GET /purchases` | `purchases` |
| [查询退款处理](10-权益与交易.md#refunds) | `GET /refunds` | `refunds` |
| [查询分润账单](10-权益与交易.md#shares) | `GET /shares` | `shares` |
| [查询可约球房](11-球友约球.md#venues) | `GET /venues` | `venues` |
| [查询约球信息](11-球友约球.md#invites) | `GET /invites` | `invites` |
| [查询约球反馈](11-球友约球.md#complaints) | `GET /complaints` | `complaints` |
| [新增球房](01-球房与订单.md#clubsCreate) | `POST /clubs` | `clubsCreate` |
| [编辑球房](01-球房与订单.md#clubsUpdate) | `PUT /clubs/{id}` | `clubsUpdate` |
| [添加管理员](01-球房与订单.md#manager) | `POST /clubs/{id}/manager` | `manager` |
| [保存设备分配](01-球房与订单.md#assign) | `POST /clubs/{id}/assign` | `assign` |
| [新增设备订单](01-球房与订单.md#ordersCreate) | `POST /orders` | `ordersCreate` |
| [编辑设备订单](01-球房与订单.md#ordersUpdate) | `PUT /orders/{id}` | `ordersUpdate` |
| [授权管理球房](02-用户管理.md#grant) | `POST /users/{id}/grant` | `grant` |
| [移除授权](02-用户管理.md#revoke) | `POST /users/{id}/revoke` | `revoke` |
| [添加备注](02-用户管理.md#memo) | `POST /users/{id}/memo` | `memo` |
| [限制账号](02-用户管理.md#restrict) | `POST /users/{id}/restrict` | `restrict` |
| [恢复账号](02-用户管理.md#restore) | `POST /users/{id}/restore` | `restore` |
| [批量登记](03-设备管理.md#register) | `POST /devices` | `register` |
| [停用或启用设备](03-设备管理.md#disable) | `POST /devices/{id}/disable` | `disable` |
| [签发盒贴](03-设备管理.md#issue) | `POST /devices/{id}/issue` | `issue` |
| [标记已读](03-设备管理.md#seen) | `POST /activations/{id}/seen` | `seen` |
| [处理用户反馈](04-纠错与复核.md#resolve) | `POST /feedback/{id}/resolve` | `resolve` |
| [新增纠错项](04-纠错与复核.md#categoriesCreate) | `POST /categories` | `categoriesCreate` |
| [编辑纠错项](04-纠错与复核.md#categoriesUpdate) | `PUT /categories/{id}` | `categoriesUpdate` |
| [启停通知设置](05-巡检与运维.md#notificationsToggle) | `POST /notifications/{id}/notificationsToggle` | `notificationsToggle` |
| [启停纠错项配置](04-纠错与复核.md#categoriesToggle) | `POST /categories/{id}/categoriesToggle` | `categoriesToggle` |
| [新增检测报表](05-巡检与运维.md#reportsCreate) | `POST /reports` | `reportsCreate` |
| [编辑检测报表](05-巡检与运维.md#reportsUpdate) | `PUT /reports/{id}` | `reportsUpdate` |
| [新增通知](05-巡检与运维.md#notificationsCreate) | `POST /notifications` | `notificationsCreate` |
| [编辑通知](05-巡检与运维.md#notificationsUpdate) | `PUT /notifications/{id}` | `notificationsUpdate` |
| [复检](05-巡检与运维.md#recheck) | `POST /reports/{id}/recheck` | `recheck` |
| [记录告警处理](05-巡检与运维.md#handle) | `POST /alerts/{id}/handle` | `handle` |
| [确认告警恢复](05-巡检与运维.md#recover) | `POST /alerts/{id}/recover` | `recover` |
| [确认服务恢复](05-巡检与运维.md#online) | `POST /services/{id}/online` | `online` |
| [保存三套规则](06-斯诺克规则.md#saveRules) | `PUT /rules/{id}` | `saveRules` |
| [修改清理周期](07-对局与录像.md#saveRetention) | `PUT /retention/{id}` | `saveRetention` |
| [更正复核](07-对局与录像.md#review) | `POST /corrections/{id}/review` | `review` |
| [新增年度报告](08-球员数据.md#annualCreate) | `POST /annual` | `annualCreate` |
| [编辑年度报告](08-球员数据.md#annualUpdate) | `PUT /annual/{id}` | `annualUpdate` |
| [新增系统公告](09-内容与广告.md#noticesCreate) | `POST /notices` | `noticesCreate` |
| [编辑系统公告](09-内容与广告.md#noticesUpdate) | `PUT /notices/{id}` | `noticesUpdate` |
| [新增电视广告](09-内容与广告.md#adsCreate) | `POST /ads` | `adsCreate` |
| [编辑电视广告](09-内容与广告.md#adsUpdate) | `PUT /ads/{id}` | `adsUpdate` |
| [下架广告](09-内容与广告.md#off) | `POST /ads/{id}/off` | `off` |
| [补发广告](09-内容与广告.md#retry) | `POST /deliveries/{id}/retry` | `retry` |
| [新增套餐商品](10-权益与交易.md#packagesCreate) | `POST /packages` | `packagesCreate` |
| [编辑套餐商品](10-权益与交易.md#packagesUpdate) | `PUT /packages/{id}` | `packagesUpdate` |
| [变更发布状态 · 年度报告](08-球员数据.md#annualPublish) | `POST /annual/{id}/annualPublish` | `annualPublish` |
| [变更发布状态 · 系统公告](09-内容与广告.md#noticesPublish) | `POST /notices/{id}/noticesPublish` | `noticesPublish` |
| [变更发布状态 · 套餐商品](10-权益与交易.md#packagesPublish) | `POST /packages/{id}/packagesPublish` | `packagesPublish` |
| [变更发布状态 · 可约球房](11-球友约球.md#venuesPublish) | `POST /venues/{id}/venuesPublish` | `venuesPublish` |
| [核对订单](10-权益与交易.md#verify) | `POST /purchases/{id}/verify` | `verify` |
| [审核退款](10-权益与交易.md#refund) | `POST /refunds/{id}/refund` | `refund` |
| [调整本期分润](10-权益与交易.md#adjust) | `POST /shares/{id}/adjust` | `adjust` |
| [回复首条未解决异议](10-权益与交易.md#answer) | `POST /shares/{id}/answer` | `answer` |
| [确认对账](10-权益与交易.md#reconcile) | `POST /shares/{id}/reconcile` | `reconcile` |
| [登记结算](10-权益与交易.md#settle) | `POST /shares/{id}/settle` | `settle` |
| [新增可约球房](11-球友约球.md#venuesCreate) | `POST /venues` | `venuesCreate` |
| [编辑可约球房](11-球友约球.md#venuesUpdate) | `PUT /venues/{id}` | `venuesUpdate` |
| [新增约球](11-球友约球.md#invitesCreate) | `POST /invites` | `invitesCreate` |
| [编辑约球](11-球友约球.md#invitesUpdate) | `PUT /invites/{id}` | `invitesUpdate` |
| [回复约球反馈](11-球友约球.md#reply) | `POST /complaints/{id}/reply` | `reply` |
| [当前管理员](00-账号与总览.md#session) | `GET /session` | `session` |
| [退出登录](00-账号与总览.md#logout) | `POST /session/logout` | `logout` |
| [上传广告素材](09-内容与广告.md#upload) | `POST /media` | `upload` |
| [查询盒贴](03-设备管理.md#label) | `GET /devices/{id}/label` | `label` |
