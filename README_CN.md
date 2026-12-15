# Hearth

Hearth 是一款可以部署在 NAS 或家庭服务器上的看板。在一个页面里打开相册和影音库，查看服务状态、主机负载和天气预报。

[English](README.md) · [Docker Compose 部署](docs/guide-cn.md#docker-compose) · [升级与备份](docs/guide-cn.md#更新与备份)

## 用 Docker 启动

```bash
docker run -d --name hearth --restart unless-stopped \
  -p 8787:8787 -v hearth-data:/data \
  cailurus/hearth:latest
```

1. 打开 `http://localhost:8787`。从其他设备访问时，把 `localhost` 换成 NAS 或服务器的 IP 地址。
2. 运行 `docker logs hearth` 查看初始密码。点击页面右上角的用户图标，用 `admin` 登录。

![Hearth 家庭看板，展示四个服务入口、天气、世界时钟、系统状态、假日、RSS、Docker 和便签](screenshot-cn.png)

[使用指南](docs/guide-cn.md) · [Docker Hub](https://hub.docker.com/r/cailurus/hearth) · [版本记录](https://github.com/cailurus/Hearth/releases) · [MIT 许可证](LICENSE)
