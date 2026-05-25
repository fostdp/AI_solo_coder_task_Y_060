const fs = require('fs');
const path = require('path');

class TestRunner {
    constructor() {
        this.tests = [];
        this.results = [];
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    async run() {
        console.log('🧪 开始运行测试...\n');
        console.log('='.repeat(60));

        for (const test of this.tests) {
            try {
                const start = Date.now();
                await test.fn();
                const duration = Date.now() - start;
                console.log(`✅ PASS: ${test.name} (${duration}ms)`);
                this.results.push({ name: test.name, status: 'pass', duration });
            } catch (error) {
                console.log(`❌ FAIL: ${test.name}`);
                console.log(`   错误: ${error.message}`);
                this.results.push({ name: test.name, status: 'fail', error: error.message });
            }
        }

        console.log('\n' + '='.repeat(60));
        const passed = this.results.filter(r => r.status === 'pass').length;
        const failed = this.results.filter(r => r.status === 'fail').length;
        console.log(`📊 测试结果: ${passed} 个通过, ${failed} 个失败`);

        return this.results;
    }

    assert(condition, message = '断言失败') {
        if (!condition) {
            throw new Error(message);
        }
    }

    assertNear(actual, expected, tolerance, message = '') {
        const diff = Math.abs(actual - expected);
        if (diff > tolerance) {
            throw new Error(`${message} 期望值 ${expected}, 实际值 ${actual}, 差异 ${diff}`);
        }
    }
}

module.exports = TestRunner;
