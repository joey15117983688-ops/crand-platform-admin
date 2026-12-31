# 创宏 S8 平台管理后台

Vue 3、Element Plus 和 Vite 前端工程。默认使用浏览器内的演示数据，启动时无需连接后端服务。

## 本地启动

推荐使用 Node.js 24 和 npm。首次获取项目时执行以下命令。

```bash
git clone https://github.com/joey15117983688-ops/crand-platform-admin.git
cd crand-platform-admin
```

在仓库根目录执行以下命令。已克隆或下载解压的项目可直接从这一步开始。

```bash
cd platform-admin
npm ci
npm run dev -- --host 127.0.0.1
```

打开 [平台总览](http://127.0.0.1:5186/#/0-0)。如果端口已被占用，请使用终端显示的地址。下次从 `platform-admin` 目录运行 `npm run dev` 即可。

## 项目与联调

| 入口 | 内容 |
| --- | --- |
| [前端工程说明](platform-admin/README.md) | 演示数据、页面入口、环境变量、构建与测试 |
| [接口联调手册](接口文档/README.md) | 请求头、字段、状态、错误码、示例及各模块索引 |
| [OpenAPI 3.0.3](接口文档/openapi.json) | 可导入 Apifox 或 Postman 的接口定义 |
| [走查报告](platform-admin/走查/走查报告.md) | 逐页核对结果、回归用例和验收范围 |

克隆后可用浏览器直接打开 `接口文档/index.html` 搜索接口，或打开 `platform-admin/走查/页面对照/index.html` 并排查看原型与 Vue 页面。两个文件均可离线使用。

如需联调，在 `platform-admin` 目录将 `.env.example` 复制为 `.env.local`，按联调手册配置 HTTP 模式并重启。仓库提供前端和拟定的接口契约，真实支付、扫码和设备操作需要相应的服务支持。
