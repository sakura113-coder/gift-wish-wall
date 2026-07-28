# 🎀 礼物清单许愿墙

一个可爱风（奶油黄温柔系）的礼物愿望墙：每个人可以发布自己的心愿，朋友看到后点「我要送 🎁」认领，**认领后只显示「已认领」、不暴露是谁**，保留惊喜感。数据由后端统一存储，多人/多设备共享同一份清单。

## ✨ 功能

- **许愿**：填昵称 → 选可爱头像（emoji 小动物/表情）→ 写愿望内容 → 可贴礼物链接（淘宝/京东等，方便照着买）。
- **愿望墙**：卡片流展示，奶油黄主色 + 米白 + 暖橙点缀，带漂浮小装饰，移动端适配。
- **认领**：点「我要送 🎁」标记已认领并变灰 + 角标，防重复；可取消认领。
- **管理**：可删除自己许下的愿望（凭本机身份令牌，他人删不了）。
- **筛选**：全部 / 待认领 / 已认领。
- **贴心细节**：撒花动画、空状态引导、记住昵称与头像、统计已认领数量。

## 🚀 本地运行（30 秒）

需要 Node.js（≥16，已自带无需安装任何依赖）。

```bash
cd 礼物清单许愿墙
node server.js
# 或： npm start
```

打开浏览器访问：**http://localhost:3000**

> 零依赖，无需 `npm install`。数据保存在 `data/wishes.json`。

## ☁️ 让朋友在各自手机上访问（公网部署）

本机 `localhost` 只有你这台电脑能看。要让闺蜜们在她们自己的手机上打开同一个清单，需要把这套程序跑在一台**公网可访问的服务器**上。推荐下面两种方式（都免费、都支持 Node + 文件存储）：

### 方式一：部署到 Render（最简单，推荐）

1. 把 `礼物清单许愿墙` 整个文件夹推到 GitHub 仓库。
2. 打开 https://render.com → New → Web Service → 关联该仓库。
3. 设置：
   - **Build Command**：留空（零依赖，不需要安装）
   - **Start Command**：`node server.js`
   - **Instance Type**：Free
4. 部署完成后，Render 会给你一个 `https://xxx.onrender.com` 的地址，发给朋友们即可。
5. 数据写在服务器磁盘的 `data/wishes.json`，正常使用即可持久保存（免费版休眠后唤醒首次稍慢，不影响数据）。

### 方式二：部署到 Railway / 腾讯云 CloudBase（云函数/云托管）

- **Railway**：导入 GitHub 仓库，Start Command 填 `node server.js`，自动分配域名。
- **CloudBase 云托管**：上传文件夹，监听 `3000` 端口（代码已读 `process.env.PORT`，自动适配），跑 `node server.js`。

### 方式三：临时用（内网穿透，适合小范围试玩）

不想上云的话，在你电脑常开服务，再用内网穿透把 `localhost:3000` 暴露为公网地址：

```bash
# 任选其一，按文档拿到公网地址后发朋友
cloudflared tunnel --url http://localhost:3000
# 或 ngrok http 3000
```

> ⚠️ 内网穿透依赖你电脑一直开机且网络通畅，适合临时玩；长期用建议方式一/二。

## 📁 目录结构

```
礼物清单许愿墙/
├── server.js          # 零依赖 Node 后端（静态托管 + 愿望 API）
├── package.json
├── public/
│   ├── index.html     # 页面结构
│   ├── style.css      # 奶油黄温柔主题样式
│   └── app.js         # 前端交互逻辑
├── data/
│   └── wishes.json    # 愿望数据（自动生成）
└── README.md
```

## 🔧 接口说明（供二次开发）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET  | `/api/wishes` | 获取全部愿望（按时间倒序，不含 ownerToken） |
| POST | `/api/wishes` | 新增愿望，body：`{name, avatar, content, link?, ownerToken}` |
| POST | `/api/wishes/:id/claim` | 切换认领状态（仅标记，不记录是谁） |
| DELETE | `/api/wishes/:id` | 删除愿望，body：`{ownerToken}`（需匹配才能删） |

## 💡 小提示

- 想换配色（比如改成粉色甜美系/马卡龙系），改 `public/style.css` 顶部 `:root` 里的变量即可。
- 想加更多头像，改 `public/app.js` 里的 `AVATARS` 数组。
- 数据文件 `data/wishes.json` 可直接备份/清空。
