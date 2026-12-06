# 墩头蓝织染工坊

一个以广东河源和平墩头蓝为主题的交互网页。可以织布、浸染、晾晒、搭配纹样，并将作品导出为明信片或文创样机。右上角的「知识盲盒」收录了 24 枚知识书签。

## 本地运行

在项目目录使用 Python 3 启动服务。

```sh
python server.py
```

在浏览器打开 [墩头蓝织染工坊](http://127.0.0.1:8000/)。Windows 上也可以双击 `desktop.pyw`，启动本地预览和自动更新服务。

织布、浸染和晾挂支持按钮操作。启用手势时，请在对应页面允许浏览器访问摄像头。

Python 服务使用标准库和 SQLite，首次运行时会在项目目录创建本地作品数据库。

## 测试

```sh
python -m unittest
node --test test_lift_gesture.mjs test_process_gestures.mjs
```
