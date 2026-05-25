const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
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

function getAnalysisPath(id) {
    return path.join(DATA_DIR, `analysis-${id}.json`);
}

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index-v2.html'));
});

app.post('/api/config', (req, res) => {
    try {
        const config = req.body;
        const id = Date.now();
        config.id = id;
        config.createdAt = new Date().toISOString();
        config.version = config.version || '2.0';
        
        fs.writeFileSync(getConfigPath(id), JSON.stringify(config, null, 2));
        
        res.json({ 
            success: true, 
            id: id, 
            message: '配置保存成功',
            version: config.version
        });
    } catch (error) {
        res.status(500).json({ success: false, message: '保存失败', error: error.message });
    }
});

app.get('/api/config', (req, res) => {
    try {
        const files = fs.readdirSync(DATA_DIR)
            .filter(f => f.startsWith('config-') && f.endsWith('.json'))
            .map(f => {
                try {
                    const content = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
                    return {
                        id: content.id,
                        version: content.version || '1.0',
                        score: content.score,
                        groupTracking: content.enableGroupTracking || false,
                        spatialGrid: content.enableSpatialGrid || false,
                        createdAt: content.createdAt,
                        boidCount: content.boidCount || 0,
                        maxSpeed: content.maxSpeed,
                        perception: content.perception
                    };
                } catch (e) {
                    return null;
                }
            })
            .filter(Boolean)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        res.json({ 
            success: true, 
            configs: files,
            totalV2: files.filter(f => f.version === '2.0').length
        });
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
        const analysisPath = getAnalysisPath(id);
        
        let deleted = [];
        if (fs.existsSync(filePath)) { fs.unlinkSync(filePath); deleted.push('config'); }
        if (fs.existsSync(trailPath)) { fs.unlinkSync(trailPath); deleted.push('trail'); }
        if (fs.existsSync(analysisPath)) { fs.unlinkSync(analysisPath); deleted.push('analysis'); }
        
        res.json({ success: true, message: `删除成功: ${deleted.join(', ')}` });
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
        trail.version = '2.0';
        
        const groupStats = {
            totalFrames: trail.frames?.length || 0,
            boidCount: trail.boidCount || 0,
            hasGroupIds: trail.frames?.[0]?.boids?.[0]?.groupId !== undefined,
            hasGroupEvents: (trail.groupEvents?.length || 0) > 0,
            avgGroupsPerFrame: 0,
            maxGroupsPerFrame: 0,
            splitCount: 0,
            mergeCount: 0
        };
        
        if (trail.frames && trail.frames.length > 0) {
            let totalGroups = 0;
            let maxGroups = 0;
            trail.frames.forEach(frame => {
                const uniqueGroups = new Set(frame.boids?.map(b => b.groupId).filter(g => g !== null) || []);
                totalGroups += uniqueGroups.size;
                maxGroups = Math.max(maxGroups, uniqueGroups.size);
            });
            groupStats.avgGroupsPerFrame = totalGroups / trail.frames.length;
            groupStats.maxGroupsPerFrame = maxGroups;
        }
        
        if (trail.groupEvents) {
            groupStats.splitCount = trail.groupEvents.filter(e => e.type === 'split').length;
            groupStats.mergeCount = trail.groupEvents.filter(e => e.type === 'merge').length;
        }
        
        trail.groupStats = groupStats;
        
        fs.writeFileSync(getTrailPath(id), JSON.stringify(trail));
        
        res.json({ 
            success: true, 
            id: id, 
            message: '轨迹保存成功',
            groupStats: groupStats
        });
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

app.post('/api/group-analysis/:trailId', (req, res) => {
    try {
        const trailId = req.params.trailId;
        const trailPath = getTrailPath(trailId);
        
        if (!fs.existsSync(trailPath)) {
            return res.status(404).json({ success: false, message: '轨迹不存在' });
        }
        
        const trail = JSON.parse(fs.readFileSync(trailPath, 'utf8'));
        const analysis = analyzeGroupDynamics(trail);
        analysis.id = Date.now();
        analysis.trailId = trailId;
        analysis.createdAt = new Date().toISOString();
        
        fs.writeFileSync(getAnalysisPath(analysis.id), JSON.stringify(analysis, null, 2));
        
        res.json({ success: true, analysis: analysis });
    } catch (error) {
        res.status(500).json({ success: false, message: '分析失败', error: error.message });
    }
});

function analyzeGroupDynamics(trail) {
    const analysis = {
        totalFrames: trail.frames?.length || 0,
        boidCount: trail.boidCount || 0,
        duration: trail.duration || 0,
        groupHistory: [],
        groupTransitions: [],
        largestGroup: { boids: 0, frame: -1 },
        smallestGroup: { boids: Infinity, frame: -1 },
        groupStability: 0,
        events: {
            splits: [],
            merges: []
        }
    };
    
    if (!trail.frames || trail.frames.length === 0) return analysis;
    
    const groupSizes = new Map();
    
    for (let frameIdx = 0; frameIdx < trail.frames.length; frameIdx++) {
        const frame = trail.frames[frameIdx];
        const groups = new Map();
        
        for (const boid of frame.boids || []) {
            const groupId = boid.groupId;
            if (groupId !== null && groupId !== undefined) {
                if (!groups.has(groupId)) groups.set(groupId, []);
                groups.get(groupId).push(boid.id);
            }
        }
        
        const frameGroups = [];
        for (const [groupId, members] of groups) {
            frameGroups.push({ groupId, size: members.length, members });
            if (members.length > analysis.largestGroup.boids) {
                analysis.largestGroup = { boids: members.length, frame: frameIdx };
            }
            if (members.length < analysis.smallestGroup.boids && members.length > 0) {
                analysis.smallestGroup = { boids: members.length, frame: frameIdx };
            }
        }
        
        analysis.groupHistory.push({
            frame: frameIdx,
            timestamp: frame.timestamp,
            groupCount: groups.size,
            groups: frameGroups.map(g => ({ groupId: g.groupId, size: g.size }))
        });
    }
    
    if (trail.groupEvents) {
        for (const event of trail.groupEvents) {
            if (event.type === 'split') {
                analysis.events.splits.push(event);
            } else if (event.type === 'merge') {
                analysis.events.merges.push(event);
            }
        }
    }
    
    let stableFrames = 0;
    for (let i = 1; i < analysis.groupHistory.length; i++) {
        if (analysis.groupHistory[i].groupCount === analysis.groupHistory[i-1].groupCount) {
            stableFrames++;
        }
    }
    analysis.groupStability = analysis.groupHistory.length > 1 
        ? stableFrames / (analysis.groupHistory.length - 1) 
        : 1;
    
    return analysis;
}

app.get('/api/stats', (req, res) => {
    try {
        const configFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('config-'));
        const trailFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('trail-'));
        const analysisFiles = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('analysis-'));
        
        let totalScore = 0;
        let maxScore = 0;
        let v2ConfigCount = 0;
        let totalGroupTracking = 0;
        let totalSpatialGrid = 0;
        
        configFiles.forEach(f => {
            try {
                const config = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
                totalScore += config.score || 0;
                maxScore = Math.max(maxScore, config.score || 0);
                if (config.version === '2.0') v2ConfigCount++;
                if (config.enableGroupTracking) totalGroupTracking++;
                if (config.enableSpatialGrid) totalSpatialGrid++;
            } catch (e) {}
        });
        
        let totalSplitEvents = 0;
        let totalMergeEvents = 0;
        let avgGroupsPerTrail = 0;
        
        trailFiles.slice(0, 10).forEach(f => {
            try {
                const trail = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'));
                if (trail.groupStats) {
                    totalSplitEvents += trail.groupStats.splitCount || 0;
                    totalMergeEvents += trail.groupStats.mergeCount || 0;
                    avgGroupsPerTrail += trail.groupStats.avgGroupsPerFrame || 0;
                }
            } catch (e) {}
        });
        
        if (trailFiles.length > 0) avgGroupsPerTrail /= Math.min(trailFiles.length, 10);
        
        res.json({
            success: true,
            stats: {
                totalConfigs: configFiles.length,
                totalTrails: trailFiles.length,
                totalAnalysis: analysisFiles.length,
                v2ConfigCount: v2ConfigCount,
                groupTrackingEnabled: totalGroupTracking,
                spatialGridEnabled: totalSpatialGrid,
                avgScore: configFiles.length > 0 ? Math.round(totalScore / configFiles.length) : 0,
                maxScore: maxScore,
                groupDynamics: {
                    totalSplitEvents,
                    totalMergeEvents,
                    avgGroupsPerTrail
                }
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: '统计失败', error: error.message });
    }
});

app.get('/api/performance-benchmark', (req, res) => {
    try {
        const { boids = '50,100,200', frames = '100' } = req.query;
        const boidCounts = boids.split(',').map(Number);
        const frameCount = parseInt(frames);
        
        const results = {
            generatedAt: new Date().toISOString(),
            frameCount: frameCount,
            benchmarks: []
        };
        
        const { BoidsEngineV2 } = require('./boids-engine-v2.js');
        
        for (const count of boidCounts) {
            const engineGrid = new BoidsEngineV2({ width: 1000, height: 700 });
            engineGrid.spawnBoids(count);
            engineGrid.enableSpatialGrid = true;
            engineGrid.enableGroupTracking = false;
            
            const startGrid = Date.now();
            for (let i = 0; i < frameCount; i++) engineGrid.update();
            const timeGrid = Date.now() - startGrid;
            const perfGrid = engineGrid.getPerformanceStats();
            
            const engineNoGrid = new BoidsEngineV2({ width: 1000, height: 700 });
            engineNoGrid.spawnBoids(count);
            engineNoGrid.enableSpatialGrid = false;
            engineNoGrid.enableGroupTracking = false;
            
            const startNoGrid = Date.now();
            for (let i = 0; i < frameCount; i++) engineNoGrid.update();
            const timeNoGrid = Date.now() - startNoGrid;
            
            results.benchmarks.push({
                boidCount: count,
                withSpatialGrid: {
                    totalTime: timeGrid,
                    avgFrameTime: timeGrid / frameCount,
                    checkedPerFrame: perfGrid.checkedCount / frameCount,
                    complexity: `${count} → O(n * k) where k=${Math.round(perfGrid.checkedCount / frameCount / count * 100) / 100}`
                },
                withoutSpatialGrid: {
                    totalTime: timeNoGrid,
                    avgFrameTime: timeNoGrid / frameCount,
                    complexity: `${count} → O(n²) = ${count * count} comparisons`
                },
                speedup: timeNoGrid / timeGrid,
                reduction: 1 - (timeGrid / timeNoGrid)
            });
        }
        
        res.json({ success: true, results: results });
    } catch (error) {
        res.status(500).json({ success: false, message: '基准测试失败', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`
    🦅 鸟群集群行为模拟服务器 v2.0 已启动!
    📍 访问地址: http://localhost:${PORT}
    📁 数据存储目录: ${DATA_DIR}
    
    🎮 可用API:
       POST /api/config                  - 保存环境配置 (v2支持群组追踪)
       GET  /api/config                  - 获取所有配置列表
       GET  /api/config/:id              - 获取单个配置
       DELETE /api/config/:id            - 删除配置及关联数据
       
       POST /api/trail                   - 保存轨迹数据 (含子群ID和事件)
       GET  /api/trail/:id               - 获取轨迹数据
       
       POST /api/group-analysis/:trailId - 执行群组动态分析
       GET  /api/stats                   - 获取系统统计 (含群组动态)
       GET  /api/performance-benchmark   - 性能基准测试 (空间哈希对比)
    
    🚀 新增特性:
       ✓ 子群ID字段存储
       ✓ 分裂/合并事件追踪
       ✓ 空间哈希性能优化
       ✓ 群组动态分析API
    `);
});
