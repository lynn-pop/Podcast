# 🚀 部署指南

## 问题诊断

如果部署后出现 `404: NOT_FOUND` 错误，通常是因为 **Liveblocks API 密钥配置问题**。

## ✅ 解决步骤

### 1. 在 Vercel 配置环境变量

1. 登录 [Vercel Dashboard](https://vercel.com/dashboard)
2. 进入你的项目
3. 点击 **Settings** → **Environment Variables**
4. 添加以下环境变量：

```
变量名: NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY
值: pk_dev_X-cxG_Ddwo6g9WOnTXaawyZfiiesMYits_wV9WlykHc7lLlCei9JCQBEL2jIDp62
```

5. 点击 **Save**

### 2. 重新部署

配置完环境变量后，需要重新部署：

- 方法1：在 Vercel Dashboard 点击 **Deployments** → 最新部署旁边的 **...** → **Redeploy**
- 方法2：推送新的代码到 Git 仓库触发自动部署

### 3. 检查 Liveblocks 配置（可选）

如果还是不行，可能需要升级 Liveblocks 计划或配置域名白名单：

1. 访问 [Liveblocks Dashboard](https://liveblocks.io/dashboard)
2. 检查你的 API Key 是否支持生产环境
3. 如果是 `pk_dev_` 开头的密钥，可能只能用于开发环境
4. 考虑升级到生产环境密钥（`pk_prod_` 开头）

### 4. 本地测试

在本地测试环境变量是否生效：

```bash
# 1. 确保 .env.local 文件存在
# 2. 重启开发服务器
npm run dev
```

## 📝 常见问题

### Q: 为什么要用环境变量？

A: 
- ✅ 安全：不会把密钥暴露在代码中
- ✅ 灵活：开发环境和生产环境可以用不同的密钥
- ✅ 标准：符合 Next.js 最佳实践

### Q: `NEXT_PUBLIC_` 前缀是什么意思？

A: Next.js 中，只有以 `NEXT_PUBLIC_` 开头的环境变量才会暴露给浏览器端代码。

### Q: 还是 404 怎么办？

A: 检查以下几点：
1. Vercel 环境变量是否正确配置
2. 是否重新部署了
3. 浏览器控制台是否有其他错误信息
4. Liveblocks API Key 是否有效

## 🔗 相关链接

- [Vercel 环境变量文档](https://vercel.com/docs/environment-variables)
- [Next.js 环境变量文档](https://nextjs.org/docs/app/building-your-application/configuring/environment-variables)
- [Liveblocks 文档](https://liveblocks.io/docs)

