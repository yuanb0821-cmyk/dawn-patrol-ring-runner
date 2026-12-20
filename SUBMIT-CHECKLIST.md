# Dawn Patrol — Ring Runner 提交清单（2026-12-20 20:00 CST 截止）
已备齐：
- game/ 离线静态游戏（three.js 已压缩为 vendor/*.min.js），16 个条目，约 0.83MB
- screenshots/ 4 张真实渲染截图 1280x720 JPEG，各 <100KiB，1-coast-turn.jpg 为封面
- main.ts（kit starter 适配）+ vendor/makefun-game.ts（kit 原样）+ serve.ts + shots.json
- dossier.json 已生成 549,045 字节；main.ts 两次运行输出逐字节一致
- LICENSE MIT + SPDX-License-Identifier 行
- 本地 git 仓库已提交（最新 commit 见 git log）
还差（等用户钱包+确认）：
1. Solana 钱包关联到 make.fun 账号（托管奖金须钱包签名提交/领奖）
2. 公开 GitHub 仓库（yuanb0821-cmyk 名下、竞赛开放后创建）并推送 commit；或走 source bundle
3. transcripts 打包（kit bundle 可发现 Muse 会话；含 usage 附加等步骤，须由顶层 agent 在子代理结束后执行）
4. 用 kit CLI check 复核后 submit（钱包签名，10 分钟有效）
