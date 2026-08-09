# 美术源文件工作区

`asset-ledger.json` 是 `docs/requirements/002-art-asset-production-list-and-prompts.md` 中 142 个明确资产 ID 的机器可校验台账。

目录约定：

- `generated/<asset-id>/source/`：生成器原始输出，必须保留版本号，禁止覆盖。
- `approved/<asset-id>/`：经人工批准的不可变母版；只有审批通过后才能进入。
- `references/rights-register/`：参考图、字体、模型、音频及生成来源的权利记录。

状态流转：`planned -> generated -> approved -> integrated`。任何权利或质量阻塞使用 `blocked`，不得把阻塞文件复制到运行时目录。

常用命令：

```powershell
node tools/seed-art-ledger.mjs
npm run validate:art
```

播种命令只用于首次建立全为 `planned` 的台账；进入生成阶段后不得用它覆盖已有状态和版本记录。
