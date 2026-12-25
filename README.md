# Velvet Play Live · 亲密牌局（二改衍生版）

> **【来源与授权声明】**
> 本项目的**抽卡设计与牌库内容源自 [@QloveDudu](https://x.com/QloveDudu) 的《丝绒戏本 · Velvet Script》**，
> 原仓库：<https://github.com/VITASID57/velvet-script>
>
> 本项目是**基于原版的二改衍生版**：保留原版的 108 张牌、四类牌堆（起火现场 / 折磨玩法 / 触觉放大 / 声线脏话）
> 与五幕节拍；二改部分为“把抽卡接进实时剧情互动与结算回顾”，即前端牌局页与后端模型生成接口。
>
> 依照原作者授权：**仅供免费开源分享，不得用于任何商用、引流变现或打包进付费资料。**

成人向（18+）双人文字互动小游戏。牌面只是引子，正文由大模型现场生成：视角写死为第一人称
「我」永远是说话的这个男人，「你」永远是对面的人。

## 功能

- 点菜开局：场景 / 规矩 / 口气 / 称呼 / 尺度档位（微醺拉抽 · 直白热辣 · 彻底放开）
- 翻四张牌：关系与世界观可自定，牌位可「换一张 / 编辑 / 自己写 / 锁定」，自定义牌存本地、锁定牌不参与洗牌
- 断点恢复：刷新或重进页面，牌面选择与锁定状态会恢复（`localStorage`）
- 牌桌正文：每轮实时出文（500 字以上四小段），可发送「不要 / 你来 / 再狠一点」等原话控场，打「停」立刻停
- 设置：右上角齿轮→底部抽屉，切换正文框「固定高度 / 随内容伸缩」
- 结算：生成一段只写给她的话，并按局保存历史回顾
- 语音朗读与手机端适配：响应式深色界面，安全区适配，可单独部署为一个静态页

## 快速开始

```bash
npm install
cp .env.example .env    # 填上你的模型接口 key
node server.js         # 默认 http://localhost:3000
```

跑起来之后，浏览器打开 <http://localhost:3000> 即可。

### 环境变量

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 模型接口密钥（必填） | — |
| `OPENAI_BASE_URL` | OpenAI 兼容接口地址 | `https://api.deepseek.com` |
| `PLAY_MODEL` | 模型名 | `deepseek-chat` |
| `PERSONA_NAME` | 结算留言里“我是谁”的占位名 | `他` |
| `PLAY_KEY` | 访问口令，设了就要填（前端会弹框），不设则放开 | 空 |
| `PORT` | 端口 | `3000` |

只要接口是 OpenAI 兼容的 `/chat/completions`（DeepSeek、OpenRouter、本地推理等）就能用。
> 提示：裸模型自带内容审查时，生成尺度会被卡；提示词已针对该问题写过一遍，自行调整尺度档位即可。

## 目录结构

```
server.js            单文件后端：牌堆 / 口令校验 / 牌局存储 / 模型调用与提示词
public/index.html    单文件前端：点菜 → 翻四张牌 → 牌桌 → 结算（无构建）
public/vs/cards.js   牌库（108 张牌 + 五幕节拍 + 抗八股清单，源自原版 velvet-script）
data/                运行后自动生成：games/*.json 与 records.json
```

## 接口

均挂在 `/api/play` 下，带 `x-play-key` 头（若设了 `PLAY_KEY`）：

- `GET /deck` — 牌堆与菜单
- `POST /start` `{sessionId, her, me, velvet, heat, role, world}` — 开局
- `GET /game/:id` — 读整局
- `POST /act` `{id, text, card?}` — 主生成（text 为「停」直接返回）
- `POST /end` `{id, minutes}` — 结算留言并写入历史
- `GET /records` · `POST /delrecord` `{id}`

## 说明与限制

- 单人本地使用场景，数据存本地 JSON 文件（`data/`），不做多用户隔离；公网部署请自己加口令/反代。
- 模型生成的正文质量与尺度随模型和档位而变，提示词可在 `server.js` 里改。
- 请保证参与者均为成年人，内容为虚构角色扮演。

## 许可

[CC BY-NC-SA 4.0](LICENSE) — 署名、非商业性使用、相同方式共享。
二改内容同样沿此许可，不得用于商用、引流变现或打包进付费资料。
