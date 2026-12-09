# ClkLog Docker 安装部署说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.5.0    |
| **版本发布时间** | 2026-12-11 |

## 1. 环境准备

### 软件依赖

- 操作系统：Linux（建议 **Ubuntu 22.04**）
- **Docker**：建议 24+
- **Docker Compose**：建议 2.27.0+（内置 `docker compose` 子命令）

验证环境命令：

```bash
docker --version
docker compose version
```

> ⚠️ 请确保服务器 **`80`** 端口未被占用（标准模式还会使用 `8081`、`8123`、`9000`、`3306`、`9092`、`2181` 端口，若仅本机或公网暴露建议通过防火墙限制数据库和 Flink 端口访问）。

### 服务器最低配置要求

- 处理器：双核 2.5GHz 或更高（推荐 4 核）
- 内存：8GB RAM 或更高
- 存储空间：至少 50GB 可用硬盘空间
- 网络：可靠的网络连接（用于拉取容器镜像，带宽建议 10Mbps+）

---

## 2. 部署模式介绍

ClkLog Docker Compose 提供两种部署模式，可根据业务量级与服务器资源选择，后续可随时互相切换：

| 模式 | 编排文件 | 数据链路 | 适用场景 |
| --- | --- | --- | --- |
| **快速模式** | `docker-compose-clklog-simple.yml` | 采集数据由 `clklog-receiver` 直接写入 ClickHouse | 中小规模流量、资源有限、快速体验（不含 Kafka / Zookeeper / Flink） |
| **标准模式** | `docker-compose-clklog-full.yml` | 采集数据先写入 Kafka，再由 Flink（`clklog-processing`）消费处理后写入 ClickHouse | 中大规模流量、需要高吞吐缓冲与流式处理 |

---

## 3. 快速模式安装

### 3.1 下载并解压部署包

1. 下载 `clklog-docker-compose-v1.5.0.tar.gz`（任选其一即可）：

   - GitHub 下载：

     ```bash
     curl -L -O https://github.com/clklog/clklog/releases/download/v1.5.0/clklog-docker-compose-v1.5.0.tar.gz
     ```

   - Gitee 下载：

     ```bash
     curl -L -O https://gitee.com/clklog/clklog/releases/download/v1.5.0/clklog-docker-compose-v1.5.0.tar.gz
     ```

   - GitCode 下载：

     ```bash
     curl -L -O https://gitcode.com/clklog/clklog/releases/download/v1.5.0/clklog-docker-compose-v1.5.0.tar.gz
     ```

2. 解压并进入部署目录：

   ```bash
   tar -zxvf clklog-docker-compose-v1.5.0.tar.gz
   cd clklog-docker-compose
   ```

### 3.2 初始化数据目录权限

在 `clklog-docker-compose` 目录内执行初始化脚本，创建持久化数据目录并设置对应容器用户权限：

```bash
bash clklog_init.sh
```

> 该脚本会创建以下目录并授权：
> - `clklog_dc_data/redis`（UID `999`）
> - `clklog_dc_data/processing/checkpoints`（UID/GID `9999`）
> - `clklog_dc_data/zookeeper`、`clklog_dc_data/kafka`（UID/GID `1001`）

### 3.3 确认配置（可选）

- `.env` 文件中已预置 `CLKLOG_VER=v1.5.0` 与默认数据库账号密码；如需自定义密码，请在首次启动前修改 `.env`（`CK_USER_PWD`、`MYSQL_ROOT_PASSWORD`、`TOKEN_SECRET` 等）。
- `clklog_dc_config/ui/config.js` 默认配置为相对路径 `BASE_API: "/api"` 与 `BASE_API_MANAGE: "/manage"`，通过 `http://YOUR_DOMAIN/` 即可自动适配 IP 或域名访问，通常**无需修改**。

### 3.4 启动与验证

1. 在 `clklog-docker-compose` 目录下启动全部服务（首次启动会自动拉取镜像并初始化 MySQL/ClickHouse，约需 1～3 分钟）：

   ```bash
   docker compose -f docker-compose-clklog-simple.yml up -d
   ```

2. 查看容器运行状态：

   ```bash
   docker compose -f docker-compose-clklog-simple.yml ps -a
   ```

   等待约 30～60 秒让 `mysql`、`clickhouse`、`clklog-init` 完成初始化后，确认各业务容器均显示为 `Up` / `healthy`。

3. 访问以下地址验证部署结果（将 `YOUR_DOMAIN` 替换为服务器 IP 或域名）：

   - **前端管理后台**：`http://YOUR_DOMAIN/`
     - 默认登录账号：`admin`，密码：`clklog`
   - **统计接口文档**：`http://YOUR_DOMAIN/api/doc.html`
   - **管理接口文档**：`http://YOUR_DOMAIN/manage/doc.html`
   - **埋点接收测试**：`http://YOUR_DOMAIN/receiver/api/gp?project=clklogapp&token=5388ed7459ba4c4cad0c8693fb85630a`

4. 埋点接入参考：[sdk-埋点集成参考](https://clklog.com/#/integration/reference)

---

## 4. 标准模式安装

### 4.1 下载、解压与初始化目录

1. 下载 `clklog-docker-compose-v1.5.0.tar.gz`（下载命令同第 3.1 节），解压并进入目录：

   ```bash
   tar -zxvf clklog-docker-compose-v1.5.0.tar.gz
   cd clklog-docker-compose
   ```

2. 执行目录初始化脚本：

   ```bash
   bash clklog_init.sh
   ```

### 4.2 启动与验证

1. 在 `clklog-docker-compose` 目录下启动标准模式全部服务（含 Zookeeper、Kafka、Flink `jobmanager` 与 `taskmanager`）：

   ```bash
   docker compose -f docker-compose-clklog-full.yml up -d
   ```

2. 查看容器运行状态：

   ```bash
   docker compose -f docker-compose-clklog-full.yml ps -a
   ```

   注意：`init-kafka` 为一次性初始化容器，自动创建 `clklog` topic 后状态变为 `Exited (0)` 属正常现象；其余常驻服务均为 `Up` / `healthy`。

3. 访问以下地址验证部署结果（将 `YOUR_DOMAIN` 替换为服务器 IP 或域名）：

   - **前端管理后台**：`http://YOUR_DOMAIN/`（默认账号：`admin` / 密码：`clklog`）
   - **Flink 后台**：`http://YOUR_DOMAIN/flink/#/overview`（确认 `clklog-processing` 作业处于 `RUNNING` 状态）
   - **统计接口文档**：`http://YOUR_DOMAIN/api/doc.html`
   - **管理接口文档**：`http://YOUR_DOMAIN/manage/doc.html`
   - **埋点接收测试**：`http://YOUR_DOMAIN/receiver/api/gp?project=clklogapp&token=5388ed7459ba4c4cad0c8693fb85630a`

4. 埋点接入参考：[sdk-埋点集成参考](https://clklog.com/#/integration/reference)

---

## 5. 运行模式切换

两种模式共用同一份持久化数据目录 `clklog_dc_data/`，可按以下步骤无缝切换（在 `clklog-docker-compose` 目录内执行）：

> ⚠️ 停止服务时**切勿添加 `-v` 参数**，也不要删除 `clklog_dc_data/` 目录，否则会丢失已有数据。

### 5.1 快速模式切换为标准模式

```bash
docker compose -f docker-compose-clklog-simple.yml down
docker compose -f docker-compose-clklog-full.yml up -d
```

启动完成后按第 4.2 节确认容器状态及 Flink 作业处于 `RUNNING`。

### 5.2 标准模式切换为快速模式

```bash
docker compose -f docker-compose-clklog-full.yml down
docker compose -f docker-compose-clklog-simple.yml up -d
```

启动完成后按第 3.4 节确认容器状态与服务可用性。

---

## 6. 常用运维与排查命令

以下以快速模式为例（标准模式将 `-f docker-compose-clklog-simple.yml` 替换为 `-f docker-compose-clklog-full.yml`）：

- **查看指定服务实时日志**（如排查 `clklog-api` 或 `jobmanager`）：

  ```bash
  docker compose -f docker-compose-clklog-simple.yml logs -f --tail=100 clklog-api
  ```

- **重启单个服务**：

  ```bash
  docker compose -f docker-compose-clklog-simple.yml restart clklog-manage
  ```

- **停止全部服务（保留数据）**：

  ```bash
  docker compose -f docker-compose-clklog-simple.yml down
  ```

- **首次启动后若 `clklog-manage` 或 `clklog-api` 报数据库/表不存在**：通常是 MySQL 或 ClickHouse 首次建表尚未完成导致，等待 30 秒或执行 `docker compose -f ... restart clklog-manage clklog-api` 即可。
