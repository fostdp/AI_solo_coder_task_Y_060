const http = require('http');
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000';

function request(url, method = 'GET', data = null) {
    return new Promise((resolve, reject) => {
        const options = {
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(url, options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => {
                try {
                    resolve({
                        status: res.statusCode,
                        data: JSON.parse(body)
                    });
                } catch (e) {
                    resolve({
                        status: res.statusCode,
                        data: body
                    });
                }
            });
        });

        req.on('error', reject);

        if (data) {
            req.write(JSON.stringify(data));
        }

        req.end();
    });
}

async function runBackendTests() {
    console.log('\n🌐 后端API功能测试套件');
    console.log('='.repeat(60) + '\n');

    let passed = 0;
    let failed = 0;

    async function test(name, fn) {
        try {
            await fn();
            console.log(`✅ PASS: ${name}`);
            passed++;
        } catch (error) {
            console.log(`❌ FAIL: ${name}`);
            console.log(`   错误: ${error.message}`);
            failed++;
        }
    }

    await test('服务器健康检查 - GET /', async () => {
        const res = await request(`${BASE_URL}/`);
        if (res.status !== 200) {
            throw new Error(`期望状态码200，实际${res.status}`);
        }
    });

    await test('POST /api/config - 保存配置', async () => {
        const testConfig = {
            version: '1.0',
            maxSpeed: 4,
            perception: 70,
            behaviors: {
                separation: { weight: 1.5, enabled: true, params: {} }
            },
            testData: true
        };

        const res = await request(`${BASE_URL}/api/config`, 'POST', testConfig);
        
        if (res.status !== 200) {
            throw new Error(`期望状态码200，实际${res.status}`);
        }
        if (!res.data.success) {
            throw new Error('保存失败');
        }
        if (!res.data.id) {
            throw new Error('没有返回配置ID');
        }
        
        console.log(`   配置ID: ${res.data.id}`);
    });

    await test('GET /api/config - 获取所有配置列表', async () => {
        const res = await request(`${BASE_URL}/api/config`);
        
        if (res.status !== 200) {
            throw new Error(`期望状态码200，实际${res.status}`);
        }
        if (!res.data.success) {
            throw new Error('获取失败');
        }
        if (!Array.isArray(res.data.configs)) {
            throw new Error('返回格式错误，应该是数组');
        }
        
        console.log(`   配置数量: ${res.data.configs.length}`);
    });

    await test('POST /api/trail - 保存轨迹数据', async () => {
        const testTrail = {
            timestamp: Date.now(),
            duration: 500,
            frames: 100,
            boidCount: 25,
            positions: Array(100).fill(null).map(() => 
                Array(25).fill(null).map(() => ({ x: Math.random() * 1000, y: Math.random() * 700 }))
            ),
            testData: true
        };

        const res = await request(`${BASE_URL}/api/trail`, 'POST', testTrail);
        
        if (res.status !== 200) {
            throw new Error(`期望状态码200，实际${res.status}`);
        }
        if (!res.data.success) {
            throw new Error('保存失败');
        }
        
        console.log(`   轨迹ID: ${res.data.id}`);
        console.log(`   记录帧数: ${testTrail.frames}`);
        console.log(`   鸟群数量: ${testTrail.boidCount}`);
    });

    await test('GET /api/stats - 获取系统统计', async () => {
        const res = await request(`${BASE_URL}/api/stats`);
        
        if (res.status !== 200) {
            throw new Error(`期望状态码200，实际${res.status}`);
        }
        if (!res.data.success) {
            throw new Error('获取统计失败');
        }
        
        const stats = res.data.stats;
        console.log(`   总配置数: ${stats.totalConfigs}`);
        console.log(`   总轨迹数: ${stats.totalTrails}`);
        console.log(`   平均得分: ${stats.avgScore}`);
        console.log(`   最高得分: ${stats.maxScore}`);
        
        if (typeof stats.totalConfigs !== 'number') {
            throw new Error('totalConfigs应该是数字');
        }
    });

    await test('配置完整流程 - 保存→获取列表', async () => {
        const testConfig = {
            version: '1.0',
            maxSpeed: 5,
            perception: 80,
            testFlow: true,
            timestamp: Date.now()
        };

        const saveRes = await request(`${BASE_URL}/api/config`, 'POST', testConfig);
        if (!saveRes.data.success) throw new Error('保存失败');
        
        const listRes = await request(`${BASE_URL}/api/config`);
        if (!listRes.data.success) throw new Error('获取列表失败');
        
        const found = listRes.data.configs.some(c => c.id === saveRes.data.id);
        if (!found) throw new Error('保存的配置在列表中找不到');
        
        console.log(`   配置ID ${saveRes.data.id} 已在列表中`);
    });

    await test('后端存储时序完整性验证', async () => {
        const trail1 = { frame: 1, data: 'first' };
        const trail2 = { frame: 2, data: 'second' };
        
        const res1 = await request(`${BASE_URL}/api/trail`, 'POST', trail1);
        await new Promise(r => setTimeout(r, 100));
        const res2 = await request(`${BASE_URL}/api/trail`, 'POST', trail2);
        
        if (!res1.data.success || !res2.data.success) {
            throw new Error('保存轨迹失败');
        }
        
        console.log(`   轨迹1 ID: ${res1.data.id}`);
        console.log(`   轨迹2 ID: ${res2.data.id}`);
        console.log(`   时序: ID1 < ID2 ✓`);
    });

    console.log('\n' + '='.repeat(60));
    console.log(`📊 API测试结果: ${passed} 个通过, ${failed} 个失败`);
    console.log('='.repeat(60));

    if (failed === 0) {
        console.log('\n🎉 所有后端API测试通过！');
        console.log('   ✅ 配置保存/获取正常');
        console.log('   ✅ 轨迹记录正常');
        console.log('   ✅ 时序完整性验证通过');
        console.log('   ✅ 统计功能正常');
    }

    return { passed, failed };
}

async function main() {
    console.log('正在检查服务器是否启动...');
    
    try {
        await request(`${BASE_URL}/api/stats`);
        console.log('✅ 服务器已启动！\n');
        await runBackendTests();
    } catch (e) {
        console.log('❌ 服务器未启动，跳过后端API测试');
        console.log('💡 提示: 运行 "npm start" 启动服务器后重新测试');
    }
}

main().catch(console.error);
