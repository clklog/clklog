# ClkLog Docker 安装部署说明

| **版权所有**     | ClkLog     |
| :--------------- | :--------- |
| **产品型号**     | 社区版   |
| **代码版本号**   | v1.6.0    |
| **版本发布时间** | 2026-12-14 |

> 本文用于**全新安装**。已经在运行的环境请按[升级操作手册](../changes/upgrade.md)升级，不要按本文重新安装，以免覆盖现有配置。该手册只覆盖 v1.5.0 → v1.6.0；v1.5.0 之前的版本请先完成上一版升级。

## 1. 环境准备

### 1.1 软件依赖

- 操作系统：Linux（建议 **Ubuntu 22.04**）
- **Docker**：建议 24+
- **Docker Compose**：建议 2.27.0+（内置 `docker compose` 子命令）。编排文件使用了 `include` 语法，最低要求 **2.20.0**，低于该版本会启动失败

验证环境命令：

```bash
docker --version
docker compose version
```

> ⚠️ 请确保服务器 **`80`** 端口未被占用。
>
> 两种模式都会在宿主机上暴露 ClickHouse 端口 `8123`、`9000` 和 MySQL 端口 `3306`。
>
> 标准模式还会额外暴露 Flink `8081`、Kafka `9092` 和 Zookeeper `2181`。
>
> 若服务器暴露在公网，请用防火墙限制上述数据库、消息队列和 Flink 端口的访问，只对外开放 `80`。

### 1.2 服务器最低配置要求

- 处理器：双核 2.5GHz 或更高（推荐 4 核）
- 内存：8GB RAM 或更高
- 存储空间：至少 50GB 可用硬盘空间
- 网络：可靠的网络连接（用于拉取容器镜像，带宽建议 10Mbps+）

---

## 2. 部署模式

ClkLog Docker Compose 提供两种部署模式。

下载、解压、目录初始化和配置确认的步骤相同。差别只在启动命令，以及验证时要确认的服务。部署后可按第 4 节互相切换。

| 模式 | 编排文件 | 数据链路 | 适用场景 |
| --- | --- | --- | --- |
| **快速模式** | `docker-compose-clklog-simple.yml` | 采集数据由 `clklog-receiver` 直接写入 ClickHouse | 中小规模流量、资源有限、快速体验（不含 Kafka / Zookeeper / Flink） |
| **标准模式** | `docker-compose-clklog-full.yml` | 采集数据先写入 Kafka，再由 Flink（`clklog-processing`）消费处理后写入 ClickHouse | 中大规模流量、需要高吞吐缓冲与流式处理 |

后文用 `<compose-file>` 表示上表中当前模式的编排文件。

---

## 3. 安装与验证

### 3.1 下载并解压部署包

1. 下载 `clklog-docker-compose-v1.6.0.tar.gz`（任选其一即可）：

   - GitHub 下载：

     ```bash
     curl -L -O https://github.com/clklog/clklog/releases/download/v1.6.0/clklog-docker-compose-v1.6.0.tar.gz
     ```

   - Gitee 下载：

     ```bash
     curl -L -O https://gitee.com/clklog/clklog/releases/download/v1.6.0/clklog-docker-compose-v1.6.0.tar.gz
     ```

   - GitCode 下载：

     ```bash
     curl -L -O https://gitcode.com/clklog/clklog/releases/download/v1.6.0/clklog-docker-compose-v1.6.0.tar.gz
     ```

2. 解压并进入部署目录：

   ```bash
   tar -zxvf clklog-docker-compose-v1.6.0.tar.gz
   cd clklog-docker-compose
   ```

### 3.2 初始化数据目录权限

在 `clklog-docker-compose` 目录内执行初始化脚本，创建持久化数据目录并设置对应容器用户权限（脚本使用 `chown`，需以 root 用户或 `sudo` 执行）：

```bash
sudo bash clklog_init.sh
```

> 该脚本会创建以下目录并授权：
> - `clklog_dc_data/redis`（UID `999`）
> - `clklog_dc_data/processing/checkpoints`（UID/GID `9999`）
> - `clklog_dc_data/zookeeper`、`clklog_dc_data/kafka`（UID/GID `1001`）

### 3.3 确认配置

- `.env` 已预置 `CLKLOG_VER=v1.6.0` 和默认数据库账号密码。

  默认值是公开的，**生产环境请务必在首次启动前修改** `.env` 中的 `CK_USER_PWD`、`MYSQL_ROOT_PASSWORD`、`TOKEN_SECRET`。

  > ⚠️ ClickHouse 密码需要**三处同时修改**，否则服务会因为认证失败而无法连接 ClickHouse：
  >
  > 1. `.env` 中的 `CK_USER_PWD`（供 api / init / manage / receiver 使用）；
  > 2. `clklog_dc_config/clickhouse/users.d/default-password.xml` 中的 `password_double_sha1_hex`，这是 ClickHouse 服务端实际校验的密码，可用 `echo -n '新密码' | sha1sum | cut -d' ' -f1 | xxd -r -p | sha1sum | cut -d' ' -f1` 生成（需要 `xxd` 命令，Ubuntu 上可通过 `apt install xxd` 安装）。修改后需重启 `clickhouse` 容器才会生效；
  > 3. `clklog_dc_config/processing/config.properties` 中的 `clickhouse.password`（标准模式 Flink 作业使用）。
  >
  > `MYSQL_ROOT_PASSWORD` 只在 MySQL **首次初始化**时生效；`clklog_dc_data/mysql` 已经生成后再修改 `.env`，需要同时在 MySQL 中修改 root 密码。

- `clklog_dc_config/ui/config.js` 默认使用相对路径 `BASE_API: "/api"`、`BASE_API_MANAGE: "/manage"`。

  通过 `http://YOUR_DOMAIN/` 访问时会自动适配 IP 或域名，通常**无需修改**。

### 3.4 启动服务

在 `clklog-docker-compose` 目录下执行。后文 `<compose-file>` 在快速模式为 `docker-compose-clklog-simple.yml`，在标准模式为 `docker-compose-clklog-full.yml`。

首次启动会拉取镜像。`clklog-init` 创建 ClickHouse 库表，其中包含机器人明细表 `log_analysis_bot`。这张表出现之前，快速模式的接收服务起不来，标准模式的 Flink 作业会在连接 ClickHouse 后退出。`jobmanager` 没有自动重启，所以先建表，再启动其余服务。

```bash
docker compose -f <compose-file> pull
docker compose -f <compose-file> up -d clickhouse redis mysql clklog-init
```

等待约 20 秒，确认机器人表已经存在（应输出 `1`）。账号、密码和库名以当前 `.env` 为准：

```bash
set -a && . ./.env && set +a
docker compose -f <compose-file> exec clickhouse \
  clickhouse-client -u "$CK_USER_NAME" --password "$CK_USER_PWD" \
  -q "EXISTS TABLE ${CLKLOG_LOG_DB}.log_analysis_bot"
```

输出不是 `1` 时，先查看初始化日志，不要继续启动接收端或 Flink：

```bash
docker compose -f <compose-file> logs --tail=200 clklog-init
```

确认后再启动全部服务：

```bash
docker compose -f <compose-file> up -d
```

### 3.5 验证

1. 查看容器运行状态。执行启动命令后约 1～3 分钟再检查，让 `mysql`、`clickhouse`、`clklog-init` 完成初始化。

   快速模式：

   ```bash
   docker compose -f docker-compose-clklog-simple.yml ps -a
   ```

   确认全部服务均为 `Up` / `healthy`。

   标准模式：

   ```bash
   docker compose -f docker-compose-clklog-full.yml ps -a
   ```

   `init-kafka` 是一次性初始化容器。创建 `clklog` topic 后状态变为 `Exited (0)`，属于正常现象。

   除 `init-kafka` 外，其余服务（含 `zookeeper`、`kafka`、`jobmanager`、`taskmanager`）均为 `Up` / `healthy`。

2. 两种模式都访问以下地址（将 `YOUR_DOMAIN` 替换为服务器 IP 或域名）：

   - **前端管理后台**：`http://YOUR_DOMAIN/`
     - 默认登录账号：`admin`，密码：`clklog`
     - 登录后侧边栏应有「机器人分析」
   - **埋点接收测试**：`http://YOUR_DOMAIN/receiver/api/gp?project=clklogapp&token=5388ed7459ba4c4cad0c8693fb85630a`
     - 返回 HTTP `200` 即表示接收服务可正常访问，可用 `curl -i "<上述地址>"` 查看状态码。

3. 标准模式再确认 Flink 作业：

   - **Flink 后台**：`http://YOUR_DOMAIN/flink/#/overview`
   - `clklog-processing` 作业处于 `RUNNING` 状态。
   - `jobmanager` 为 `Exited`，且日志里出现 `log_analysis_bot` 不存在时，回到第 3.4 节确认该表，然后重新执行 `docker compose -f docker-compose-clklog-full.yml up -d`。

4. 埋点接入参考：[SDK 埋点集成参考](https://clklog.com/integration/reference.html)

---

## 4. 运行模式切换

两种模式共用 `clklog_dc_data/`。在 `clklog-docker-compose` 目录内执行下列命令。

> ⚠️ 停止服务时**不要添加 `-v` 参数**，也不要删除 `clklog_dc_data/`。
>
> 否则会丢失已有数据。

### 4.1 快速模式切换为标准模式

```bash
docker compose -f docker-compose-clklog-simple.yml down
docker compose -f docker-compose-clklog-full.yml up -d
```

启动完成后按第 3.5 节确认容器状态，并确认 Flink 作业处于 `RUNNING`。若 `jobmanager` 因缺少 `log_analysis_bot` 退出，先按第 3.4 节确认该表，再执行一次上面的 `up -d`。

### 4.2 标准模式切换为快速模式

```bash
docker compose -f docker-compose-clklog-full.yml down
docker compose -f docker-compose-clklog-simple.yml up -d
```

启动完成后按第 3.5 节确认全部服务为 `Up` / `healthy`，并确认前端和埋点接收地址可访问。

---

## 5. 常用运维与排查命令

将 `<compose-file>` 换成当前模式的编排文件。

- **查看指定服务实时日志**（如排查 `clklog-api` 或 `jobmanager`）：

  ```bash
  docker compose -f <compose-file> logs -f --tail=100 clklog-api
  ```

- **重启单个服务**：

  ```bash
  docker compose -f <compose-file> restart clklog-manage
  ```

- **停止全部服务（保留数据）**：

  ```bash
  docker compose -f <compose-file> down
  ```

- **首次启动后若 `clklog-manage` 或 `clklog-api` 报数据库或表不存在**：

  通常是 MySQL 或 ClickHouse 首次建表还没完成。等待 30 秒，或执行：

  ```bash
  docker compose -f <compose-file> restart clklog-manage clklog-api
  ```
