const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

const DATA_DIR = path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}

function getConfigPath(id) {
    return path.join(DATA_DIR, `config-${id}.json`);
}

function getTrailPath(id) {
    return path.join(DATA_DIR, `trail-${id}.json`);
}

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/config', (req, res) => {
    try {
        const config = req.body;
        const id = Date.now();
        config.id = id;
        config.createdAt = new Date().toISOString();
        
        fs.writeFileSync(getConfigPath(id), JSON.stringify(config, null, 2));
        
        res.json({ success: true, id: id, message: '配置保存成功' });
    } catch (error) {
        res.status(500).json({ success: false, message: '保存失败', error: error.message });
    }
});

app.get('/api/config', (req, res) => {
    try {
        const files = fs.readdirSync(DATA_DIR)
            .filter(f => f.startsWith('config-') && f.endsWith('.json'))
            .map(f => {
                const content = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
                return {
                    id: content.id,
                    score: content.score,
                    createdAt: content.createdAt,
                    params: content.params
                };
            })
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        res.json({ success: true, configs: files });
    } catch (error) {
        res.status(500).json({ success: false, message: '读取失败', error: error.message });
    }
});

app.get('/api/config/:id', (req, res) => {
    try {
        const id = req.params.id;
        const filePath = getConfigPath(id);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: '配置不存在' });
        }
        
        const config = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        res.json({ success: true, config: config });
    } catch (error) {
        res.status(500).json({ success: false, message: '读取失败', error: error.message });
    }
});

app.delete('/api/config/:id', (req, res) => {
    try {
        const id = req.params.id;
        const filePath = getConfigPath(id);
        const trailPath = getTrailPath(id);
        
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        if (fs.existsSync(trailPath)) {
            fs.unlinkSync(trailPath);
        }
        
        res.json({ success: true, message: '删除成功' });
    } catch (error) {
        res.status(500).json({ success: false, message: '删除失败', error: error.message });
    }
});

app.post('/api/trail', (req, res) => {
    try {
        const trail = req.body;
        const id = Date.now();
        trail.id = id;
        trail.createdAt = new Date().toISOString();
        
        fs.writeFileSync(getTrailPath(id), JSON.stringify(trail, null, 2));
        
        res.json({ success: true, id: id, message: '轨迹保存成功' });
    } catch (error) {
        res.status(500).json({ success: false, message: '保存失败', error: error.message });
    }
});

app.get('/api/trail/:id', (req, res) => {
    try {
        const id = req.params.id;
        const filePath = getTrailPath(id);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ success: false, message: '轨迹不存在' });
        }
        
        const trail = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        res.json({ success: true, trail: trail });
    } catch (error) {
        res.status(500).json({ success: false, message: '读取失败', error: error.message });
    }
});

app.get('/api/stats', (req, res) => {
    try {
        const configFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('config-'));
        const trailFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('trail-'));
        
        let totalScore = 0;
        let maxScore = 0;
        
        configFiles.forEach(f => {
            try {
                const config = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
                totalScore += config.score || 0;
                maxScore = Math.max(maxScore, config.score || 0);
            } catch (e) {}
        });
        
        res.json({
            success: true,
            stats: {
                totalConfigs: configFiles.length,
                totalTrails: trailFiles.length,
                avgScore: configFiles.length > 0 ? Math.round(totalScore / configFiles.length) : 0,
                maxScore: maxScore
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: '统计失败', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`
    🦅 鸟群集群行为模拟服务器已启动!
    📍 访问地址: http://localhost:${PORT}
    📁 数据存储目录: ${DATA_DIR}
    
    🎮 可用API:
       POST /api/config      - 保存配置
       GET  /api/config      - 获取所有配置列表
       GET  /api/config/:id  - 获取单个配置
       DELETE /api/config/:id - 删除配置
       POST /api/trail       - 保存轨迹
       GET  /api/trail/:id   - 获取轨迹
       GET  /api/stats       - 获取统计信息
    `);
});
