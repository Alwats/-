require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Article = require('./models/Article');
const Comment = require('./models/Comment');

async function upsertUser({ username, email, password, role, status }) {
  const passwordHash = await bcrypt.hash(password, 10);
  return User.findOneAndUpdate(
    { username },
    { username, email, passwordHash, role, status },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function seed() {
  await connectDB();

  const admin = await upsertUser({
    username: 'zhanghua',
    email: 'zhanghua@163.com',
    password: '123456',
    role: 'admin',
    status: 'active'
  });

  const normal = await upsertUser({
    username: 'fhua',
    email: 'fhua@163.com',
    password: '123456',
    role: 'user',
    status: 'active'
  });

  await upsertUser({
    username: 'itheima',
    email: 'itheima@itcast.cn',
    password: '123456',
    role: 'admin',
    status: 'active'
  });

  const count = await Article.countDocuments();
  if (count === 0) {
    const articles = await Article.insertMany([
      {
        title: '阿里巴巴旗下新体验',
        author: admin._id,
        category: '互联网',
        publishDate: new Date('2020-10-01'),
        summary: '虚拟商店拓展客户体验边界，将数字化、移动端和线下服务组合在一起。',
        content:
          '<p>“1688 Virtual shop” 是面向商家和客户的新体验。它通过页面展示、移动端导览和内容运营，让用户能够快速了解商品信息并完成互动。</p><p>博客系统前台用于展示这类文章，后台则负责文章发布、修改和评论管理。</p>',
        status: 'published'
      },
      {
        title: 'Express 项目环境搭建',
        author: admin._id,
        category: 'Node.js',
        publishDate: new Date('2020-10-02'),
        summary: '使用 Express 框架、MongoDB 数据库和模板引擎完成项目结构搭建。',
        content:
          '<p>Express 适合快速搭建 Web 应用。本项目拆分为路由、模型、模板和静态资源目录，便于后续维护。</p>',
        status: 'published'
      },
      {
        title: 'MongoDB 在博客系统中的应用',
        author: normal._id,
        category: '数据库',
        publishDate: new Date('2020-10-03'),
        summary: '文章、用户、评论分别存储在 MongoDB 集合中，并通过 Mongoose 建立关联。',
        content:
          '<p>MongoDB 的文档模型适合保存文章内容。Mongoose 提供 Schema、校验和关联查询能力，让后台管理更清晰。</p>',
        status: 'published'
      }
    ]);

    await Comment.insertMany([
      {
        article: articles[0]._id,
        nickname: '游客',
        email: 'guest@example.com',
        content: '文章内容很清晰，前台评论功能可以正常发布。'
      },
      {
        article: articles[1]._id,
        nickname: '张华',
        email: 'zhanghua@163.com',
        content: '后台文章管理页面可以继续扩展分类筛选。'
      }
    ]);
  }

  console.log('Seed completed. Login with zhanghua / 123456');
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
