# 博客管理系统

基于 Express、MongoDB、EJS 模板引擎实现的博客管理系统，包含前台文章浏览、文章详情、评论发布，以及后台用户登录、用户管理、修改密码、文章发布和文章管理等功能。

## 运行

1. 安装并启动 MongoDB。
2. 复制环境变量文件：

```bash
copy .env.example .env
```

3. 安装依赖并写入示例数据：

```bash
npm.cmd install
npm.cmd run seed
npm.cmd start
```

4. 打开：

- 前台首页：http://localhost:3000
- 后台登录：http://localhost:3000/admin/login

默认账号：

- 管理员：`zhanghua` / `123456`
- 普通用户：`fhua` / `123456`

## 权限说明

- 管理员可以进入博客后台，管理用户、文章和评论。
- 普通用户不能访问博客后台，也不能修改或删除文章。
- 普通用户登录后可以在前台发布新文章和修改自己的密码。
- 文章发布和评论发布都必须先登录。

如需连接远程 MongoDB，请修改 `.env` 中的 `MONGODB_URI`。
