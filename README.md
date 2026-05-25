# 🦅 鸟群集群行为模拟 - 插件化Boids引擎

一个基于插件架构的交互式鸟群集群行为模拟系统，支持自定义行为扩展。

## ✨ 功能特性

### 🏗️ 插件化架构
- **独立Boids引擎**: 完整抽象的核心引擎，与UI完全分离
- **行为接口定义**: 统一的Behavior接口规范
- **动态插件管理**: 支持运行时添加/移除/启用/禁用行为
- **权重向量系统**: 通过外部权重向量统一配置行为组合

### 🎮 核心玩法
- **五种内置行为插件**:
  - ✅ 分离(Separation): 避免与邻近同伴碰撞
  - ✅ 对齐(Alignment): 朝向邻近同伴的平均方向
  - ✅ 凝聚(Cohesion): 朝向邻近同伴的平均位置
  - ✅ 障碍物回避(ObstacleAvoidance): 自动避开静态障碍物
  - ✅ 捕食者回避(PredatorAvoidance): 紧急逃离捕食者威胁
- **实时交互**: 用户可在Canvas上放置障碍物和捕食者
- **动态避障**: 鸟群会自动避开障碍物和捕食者
- **分裂合并**: 鸟群在遇到障碍时会自动分裂并重新汇合

### 🎛️ 参数调节
- 分离权重: 控制鸟只之间避免碰撞的强度
- 对齐权重: 控制鸟只朝邻居平均方向移动的程度
- 凝聚权重: 控制鸟只向群体中心聚集的倾向
- 视野范围: 调节每只鸟能感知到的邻居距离
- 最大速度: 控制鸟群的飞行速度
- 行为开关: 可单独启用/禁用任意行为插件

### 🏆 得分系统
- 群体凝聚度评分
- 障碍物/捕食者放置奖励
- 参数平衡度奖励
- 实时统计显示

### 💾 数据存储
- 本地localStorage自动保存配置
- 支持导出JSON配置文件
- Node.js后端服务器提供RESTful API
- 支持环境配置和群体轨迹持久化存储

### 🔌 可扩展性
- 自定义行为接口
- 参数化行为配置
- 上下文注入机制
- 示例自定义行为: WindBehavior, AttractionBehavior, RepulsionBehavior

## 🚀 快速开始

### 方式一: 直接打开
1. 直接在浏览器中打开 `index.html` 文件即可使用
2. 所有功能都在前端实现，无需服务器

### 方式二: 使用Node.js服务器 (推荐)
1. 安装依赖:
```bash
npm install
```

2. 启动服务器:
```bash
npm start
```

3. 在浏览器中访问: `http://localhost:3000`

## 🎯 使用说明

### 基本操作
1. **观察模式**: 默认模式，可观看鸟群自然行为
2. **放置障碍物**: 点击"放置障碍物"按钮后，在Canvas上点击即可放置绿色圆形障碍物
3. **放置捕食者**: 点击"放置捕食者"按钮后，在Canvas上点击即可放置红色捕食者（会自动移动）
4. **重置**: 点击"🔄 重置鸟群"按钮可重置所有状态

### 参数调节技巧
- **想要紧密集群**: 提高凝聚权重，降低分离权重
- **想要分散飞行**: 提高分离权重，降低凝聚权重
- **想要整齐划一**: 提高对齐权重
- **想要避开障碍**: 障碍物附近鸟群会自动绕行

### 得分优化
- 保持良好的群体凝聚度
- 适当放置障碍物和捕食者增加难度
- 保持三种行为参数在合理范围内

## 📡 API接口 (服务器模式)

启动Node.js服务器后可使用以下API:

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/config | 保存环境配置 |
| GET | /api/config | 获取所有配置列表 |
| GET | /api/config/:id | 获取单个配置详情 |
| DELETE | /api/config/:id | 删除指定配置 |
| POST | /api/trail | 保存群体轨迹 |
| GET | /api/trail/:id | 获取轨迹数据 |
| GET | /api/stats | 获取系统统计信息 |

## 📁 项目结构

```
Y_060/
├── index.html           # 主页面
├── boids-engine.js     # 🔥 插件化Boids核心引擎 (新)
├── app.js              # UI交互逻辑 (使用引擎)
├── custom-behaviors.js # 自定义行为示例
├── server.js           # Node.js后端服务器
├── package.json        # 项目依赖配置
├── data/               # 数据存储目录 (自动创建)
│   ├── config-*.json  # 保存的环境配置
│   └── trail-*.json   # 保存的群体轨迹
└── README.md           # 项目说明文档
```

## 🏛️ 架构设计

### 核心组件

#### 1. Vector类
- 2D向量运算封装
- 支持加减乘除、归一化、限制长度等操作

#### 2. Behavior抽象基类
所有行为必须继承此类并实现`calculate`方法：

```javascript
class MyBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('behaviorName', weight);
        this.setParam('param1', value1);  // 设置行为参数
    }

    calculate(boid, context) {
        // 计算对单个boid的作用力
        // boid: 当前个体
        // context: 全局上下文 (包含所有boids, obstacles, predators等)
        return new Vector(dx, dy);
    }
}
```

#### 3. WeightVector权重向量
- 统一管理所有行为的权重
- 支持序列化/反序列化
- 可通过外部配置动态调整

#### 4. BoidsEngine核心引擎
```javascript
const engine = new BoidsEngine({
    width: 1000,
    height: 700,
    maxSpeed: 4,
    perception: 70
});

// 添加行为
engine.addBehavior(new SeparationBehavior(1.5));

// 动态调节权重
engine.setBehaviorWeight('separation', 2.0);

// 启用/禁用行为
engine.enableBehavior('separation');
engine.disableBehavior('separation');

// 设置行为参数
engine.setBehaviorParam('separation', 'perceptionRadius', 60);

// 更新和渲染
engine.update();
engine.draw(ctx);
```

### 🧠 内置行为详解

#### SeparationBehavior (分离)
- 避免与邻近同伴碰撞
- 参数: `perceptionRadius` (感知半径), `maxForce` (最大力)

#### AlignmentBehavior (对齐)
- 朝向邻近同伴的平均方向
- 参数: `perceptionRadius` (感知半径), `maxForce` (最大力)

#### CohesionBehavior (凝聚)
- 朝向邻近同伴的平均位置
- 参数: `perceptionRadius` (感知半径), `maxForce` (最大力)

#### ObstacleAvoidanceBehavior (障碍物回避)
- 检测并避开静态障碍物
- 参数: `avoidDistance` (回避距离), `maxForce` (最大力)

#### PredatorAvoidanceBehavior (捕食者回避)
- 紧急逃离捕食者威胁
- 参数: `avoidDistance` (回避距离), `maxForce` (最大力)

## 🔌 开发自定义行为

### 步骤1: 继承Behavior基类
```javascript
class WindBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('wind', weight);  // 行为名称
        this.setParam('directionX', 1);  // 设置参数
        this.setParam('directionY', 0);
    }

    calculate(boid, context) {
        // 计算力
        const dx = this.getParam('directionX', 1);
        const dy = this.getParam('directionY', 0);
        return new Vector(dx, dy);
    }
}
```

### 步骤2: 注册到引擎
```javascript
engine.addBehavior(new WindBehavior(0.5));
```

### 步骤3: 动态调节
```javascript
// 修改权重
engine.setBehaviorWeight('wind', 1.0);

// 修改参数
engine.setBehaviorParam('wind', 'directionX', 0.5);

// 启用/禁用
engine.enableBehavior('wind');
engine.disableBehavior('wind');
```

### 已提供的自定义行为示例
- **WindBehavior**: 模拟风的作用力
- **AttractionBehavior**: 吸引到特定点
- **RepulsionBehavior**: 从特定点排斥

## 🎨 技术栈

- **前端**: 原生JavaScript + HTML5 Canvas
- **架构**: 插件化设计, 面向对象
- **后端**: Node.js + Express
- **数据存储**: 本地JSON文件
- **样式**: 纯CSS实现, 无外部依赖

## 📝 许可证

MIT License

## 🤝 贡献

欢迎提交Issue和Pull Request！
