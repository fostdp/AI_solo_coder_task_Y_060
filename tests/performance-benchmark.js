const { BoidsEngineV2 } = require('../boids-engine-v2.js');

async function runBenchmark() {
    console.log('\n' + '='.repeat(80));
    console.log('🚀 鸟群集群行为模拟 - 性能基准测试 v2.0');
    console.log('='.repeat(80));
    
    const testCases = [
        { boids: 25, frames: 200 },
        { boids: 50, frames: 200 },
        { boids: 100, frames: 150 },
        { boids: 200, frames: 100 },
        { boids: 500, frames: 50 }
    ];
    
    const results = [];
    
    for (const test of testCases) {
        console.log(`\n📊 测试场景: ${test.boids} 只鸟, ${test.frames} 帧`);
        console.log('-'.repeat(80));
        
        const row = { boids: test.boids };
        
        for (const useSpatialGrid of [true, false]) {
            const label = useSpatialGrid ? '✅ 空间哈希' : '❌ 暴力搜索';
            console.log(`\n${label}:`);
            
            const engine = new BoidsEngineV2({ 
                width: 1000, 
                height: 700,
                gridCellSize: 70
            });
            engine.spawnBoids(test.boids);
            engine.enableSpatialGrid = useSpatialGrid;
            engine.enableGroupTracking = false;
            
            const startTime = Date.now();
            for (let i = 0; i < test.frames; i++) {
                engine.update();
            }
            const totalTime = Date.now() - startTime;
            const avgFrameTime = totalTime / test.frames;
            const perf = engine.getPerformanceStats();
            
            console.log(`   总耗时: ${totalTime}ms`);
            console.log(`   平均每帧: ${avgFrameTime.toFixed(3)}ms`);
            console.log(`   FPS: ${(1000 / avgFrameTime).toFixed(1)}`);
            
            if (useSpatialGrid) {
                const checkedPerFrame = perf.checkedCount / test.frames;
                const avgNeighbors = checkedPerFrame / test.boids;
                console.log(`   每帧检查: ${Math.round(checkedPerFrame)} 次`);
                console.log(`   平均邻域: ${avgNeighbors.toFixed(1)} 只鸟`);
                console.log(`   网格单元: ${perf.gridCells}`);
                
                row.gridTime = totalTime;
                row.gridAvgTime = avgFrameTime;
                row.gridChecked = checkedPerFrame;
                row.gridNeighbors = avgNeighbors;
                row.gridCells = perf.gridCells;
            } else {
                const comparisons = test.boids * test.boids;
                console.log(`   每帧检查: ${comparisons} 次 (O(n²))`);
                console.log(`   复杂度: n² = ${comparisons}`);
                
                row.noGridTime = totalTime;
                row.noGridAvgTime = avgFrameTime;
                row.noGridComparisons = comparisons;
            }
        }
        
        const speedup = row.noGridTime / row.gridTime;
        const reduction = ((1 - row.gridTime / row.noGridTime) * 100).toFixed(1);
        row.speedup = speedup;
        row.reduction = reduction;
        
        console.log(`\n📈 加速比: ${speedup.toFixed(2)}x`);
        console.log(`📉 耗时减少: ${reduction}%`);
        
        results.push(row);
    }
    
    console.log('\n\n' + '='.repeat(80));
    console.log('📊 综合对比表');
    console.log('='.repeat(80));
    console.log('\n鸟群数量 | 空间哈希 | 暴力搜索 | 加速比 | 耗时减少');
    console.log('-'.repeat(70));
    
    for (const r of results) {
        const gridStr = `${r.gridAvgTime.toFixed(2)}ms`.padEnd(10);
        const noGridStr = `${r.noGridAvgTime.toFixed(2)}ms`.padEnd(10);
        const speedupStr = `${r.speedup.toFixed(2)}x`.padEnd(7);
        const reductionStr = `${r.reduction}%`.padEnd(10);
        
        console.log(`  ${String(r.boids).padEnd(6)} | ${gridStr} | ${noGridStr} | ${speedupStr} | ${reductionStr}`);
    }
    
    console.log('\n\n' + '='.repeat(80));
    console.log('🧮 复杂度分析');
    console.log('='.repeat(80));
    
    console.log('\n✅ 空间哈希 (Spatial Hashing):');
    console.log('   时间复杂度: O(n * k), k ≈ 5-15');
    console.log('   每只鸟只检查相同/相邻网格单元内的邻居');
    console.log('   当 n > 100 时优势明显');
    
    console.log('\n❌ 暴力搜索 (Brute Force):');
    console.log('   时间复杂度: O(n²)');
    console.log('   每只鸟检查所有其他鸟');
    console.log('   n=500 时需 250,000 次距离计算');
    
    console.log('\n' + '='.repeat(80));
    console.log('🎯 空间哈希优化成果');
    console.log('='.repeat(80));
    
    const case200 = results.find(r => r.boids === 200);
    const case500 = results.find(r => r.boids === 500);
    
    if (case200) {
        console.log(`\n200只鸟时:`);
        console.log(`   加速: ${case200.speedup.toFixed(2)}x`);
        console.log(`   耗时减少: ${case200.reduction}%`);
        console.log(`   检查次数减少: ${((1 - case200.gridChecked / case200.noGridComparisons) * 100).toFixed(1)}%`);
    }
    
    if (case500) {
        console.log(`\n500只鸟时:`);
        console.log(`   加速: ${case500.speedup.toFixed(2)}x`);
        console.log(`   耗时减少: ${case500.reduction}%`);
        console.log(`   检查次数减少: ${((1 - case500.gridChecked / case500.noGridComparisons) * 100).toFixed(1)}%`);
    }
    
    console.log('\n\n' + '='.repeat(80));
    console.log('🏆 群组追踪功能测试');
    console.log('='.repeat(80));
    
    const engine = new BoidsEngineV2({ width: 1000, height: 700 });
    engine.spawnBoids(50);
    engine.enableSpatialGrid = true;
    engine.enableGroupTracking = true;
    
    const obstacles = [];
    for (let i = 0; i < 3; i++) {
        obstacles.push({ pos: { x: 450 + i * 50, y: 300 + i * 40 }, radius: 30 });
    }
    engine.setObstacles(obstacles);
    
    console.log('\n🦅 放置障碍物，观察鸟群分裂...');
    
    for (let i = 0; i < 100; i++) {
        engine.update();
    }
    
    const groups = engine.getGroups();
    const events = engine.getGroupEvents();
    const splitEvents = events.filter(e => e.type === 'split');
    const mergeEvents = events.filter(e => e.type === 'merge');
    
    console.log(`\n📊 群组追踪结果:`);
    console.log(`   子群数量: ${Object.keys(groups).length}`);
    console.log(`   分裂事件: ${splitEvents.length}`);
    console.log(`   合并事件: ${mergeEvents.length}`);
    
    for (const [groupId, members] of Object.entries(groups)) {
        console.log(`   群组 ${groupId}: ${members.length} 只鸟`);
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('✅ 所有测试完成!');
    console.log('='.repeat(80));
    
    return results;
}

runBenchmark().catch(console.error);
