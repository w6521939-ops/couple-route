#!/usr/bin/env node

/**
 * 恋程 CoupleRoute - 情侣假期城市游玩攻略 Skill
 * 
 * 调用高德开放平台 API，为情侣生成专属城市约会攻略
 * 
 * 环境变量：
 *   AMAP_API_KEY - 高德 Web 服务 API Key（必填）
 */

const AMAP_API_KEY = process.env.AMAP_API_KEY || '';
const AMAP_BASE_URL = 'https://restapi.amap.com/v3';

/**
 * 高德 API 通用请求方法
 */
async function amapRequest(path, params = {}) {
  const url = new URL(`${AMAP_BASE_URL}/${path}`);
  url.searchParams.set('key', AMAP_API_KEY);
  url.searchParams.set('output', 'JSON');
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString());
  return res.json();
}

/**
 * 天气查询
 */
async function getWeather(city) {
  return amapRequest('weather/weatherInfo', {
    city,
    extensions: 'all'
  });
}

/**
 * 地理编码 - 城市名转坐标
 */
async function geocode(address) {
  return amapRequest('geocode/geo', {
    address
  });
}

/**
 * 关键词 POI 搜索
 */
async function searchPOI(keywords, city, offset = 20) {
  return amapRequest('place/text', {
    keywords,
    city,
    offset,
    extensions: 'all'
  });
}

/**
 * 周边搜索
 */
async function searchAround(keywords, location, radius = 5000) {
  return amapRequest('place/around', {
    keywords,
    location,
    radius,
    extensions: 'all'
  });
}

/**
 * POI 详情
 */
async function getPOIDetail(id) {
  return amapRequest('place/detail', {
    id
  });
}

/**
 * 路线规划（步行）
 */
async function planRoute(origin, destination) {
  return amapRequest('direction/walking', {
    origin,
    destination
  });
}

/**
 * 静态地图生成
 */
function generateStaticMapURL(center, zoom, markers, size = '750*500') {
  const params = new URLSearchParams({
    key: AMAP_API_KEY,
    location: center,
    zoom: String(zoom),
    size,
    markers: markers.join('|'),
    scale: '2'
  });
  return `https://restapi.amap.com/v3/staticmap?${params.toString()}`;
}

/**
 * 主函数 - 生成情侣约会攻略
 */
async function generateCoupleRoute({ city, date, preferences = ['浪漫', '文艺'] }) {
  console.log(`\n💕 恋程 CoupleRoute - 情侣约会攻略生成器\n`);
  console.log(`📍 目标城市：${city}`);
  console.log(`📅 出行日期：${date}`);
  console.log(`🏷️ 偏好风格：${preferences.join('、')}\n`);

  // Step 1: 地理编码获取城市坐标
  console.log('🔍 正在获取城市坐标...');
  const geoResult = await geocode(city);
  if (geoResult.status !== '1' || !geoResult.geocodes?.length) {
    console.error('❌ 城市名称无法识别，请检查输入');
    return;
  }
  const cityCenter = geoResult.geocodes[0].location;
  const adcode = geoResult.geocodes[0].adcode;
  console.log(`   坐标：${cityCenter}`);

  // Step 2: 天气查询
  console.log('🌤️ 正在查询天气...');
  const weatherResult = await getWeather(adcode);
  let weatherInfo = '暂无天气数据';
  if (weatherResult.status === '1' && weatherResult.forecasts?.length) {
    const today = weatherResult.forecasts[0];
    const cast = today.casts[0];
    weatherInfo = `${cast.dayweather}，${cast.nighttemp}~${cast.daytemp}°C`;
    console.log(`   天气：${weatherInfo}`);
  }

  // Step 3: POI 搜索 - 根据偏好搜索不同类型地点
  console.log('📍 正在搜索约会地点...');
  
  const searchTasks = [];
  const keywordMap = {
    '浪漫': ['日落 观景', '夜景', '湖畔公园', '高空观景'],
    '文艺': ['咖啡馆', '艺术区', '博物馆', '书店', '文创园'],
    '活力': ['公园', '骑行', '徒步', '户外运动'],
    '治愈': ['动物园', '海洋馆', '手作', '温泉', '花海']
  };

  for (const pref of preferences) {
    const keywords = keywordMap[pref] || ['景点', '公园'];
    for (const kw of keywords) {
      searchTasks.push(searchPOI(kw, city, 10));
    }
  }

  // 搜索餐厅
  searchTasks.push(searchPOI('网红餐厅 约会', city, 10));
  searchTasks.push(searchAround('特色餐厅 烤鸭', cityCenter, 8000));

  const results = await Promise.all(searchTasks);
  
  // 汇总 POI
  const allPOIs = [];
  for (const result of results) {
    if (result.status === '1' && result.pois) {
      allPOIs.push(...result.pois);
    }
  }

  // 去重
  const seen = new Set();
  const uniquePOIs = allPOIs.filter(poi => {
    if (seen.has(poi.id)) return false;
    seen.add(poi.id);
    return true;
  });

  // 按评分排序
  uniquePOIs.sort((a, b) => (b.biz_ext?.rating || 0) - (a.biz_ext?.rating || 0));

  // 选取 Top 地点
  const selectedPOIs = uniquePOIs.slice(0, 6);
  console.log(`   找到 ${uniquePOIs.length} 个候选地点，精选 ${selectedPOIs.length} 个\n`);

  // Step 4: 生成攻略
  const timeSlots = ['09:00', '10:30', '12:00', '14:30', '17:00', '19:30'];
  const stayDurations = ['1.5 小时', '1 小时', '1 小时', '2 小时', '1.5 小时', '1 小时'];

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`💕 ${city}情侣约会攻略`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`\n🌤️ 天气：${weatherInfo}`);
  console.log('👗 穿搭建议：浅色系衣服，下午可带一件薄外套\n');

  selectedPOIs.forEach((poi, i) => {
    const time = timeSlots[i] || '20:00';
    const duration = stayDurations[i] || '1 小时';
    const rating = poi.biz_ext?.rating || '暂无';
    const types = poi.type?.split(';').pop() || '';
    
    console.log(`📍 ${time} - ${poi.name}`);
    console.log(`   ${poi.address || '地址未知'}`);
    if (rating !== '暂无') console.log(`   ⭐ 评分：${rating}`);
    console.log(`   ⏱️ 建议停留：${duration}`);
    console.log('');
  });

  // Step 5: 生成静态地图 URL
  const markers = selectedPOIs.map((poi, i) => {
    const loc = poi.location || cityCenter;
    const label = String.fromCharCode(65 + i); // A, B, C...
    return `${label},${i + 1},${loc}`;
  });

  const mapURL = generateStaticMapURL(cityCenter, 12, markers);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🗺️ 路线地图已生成');
  console.log(`🔗 ${mapURL}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  return {
    city,
    date,
    preferences,
    weather: weatherInfo,
    pois: selectedPOIs,
    mapURL
  };
}

// CLI 入口
const args = process.argv.slice(2);
if (args.length === 0) {
  console.log(`
💕 恋程 CoupleRoute - 情侣假期城市游玩攻略

用法：
  node couple-route.mjs <城市> [日期] [偏好1,偏好2]

示例：
  node couple-route.mjs 北京 "2026-06-28" "浪漫,文艺"
  node couple-route.mjs 杭州 "2026-06-29" "浪漫,治愈"
  node couple-route.mjs 上海 "2026-06-28" "文艺,活力"

偏好选项：浪漫、文艺、活力、治愈
  `);
  process.exit(0);
}

const city = args[0];
const date = args[1] || new Date().toISOString().split('T')[0];
const prefs = args[2] ? args[2].split(',').map(s => s.trim()) : ['浪漫', '文艺'];

generateCoupleRoute({ city, date, preferences: prefs }).catch(err => {
  console.error('❌ 生成攻略失败：', err.message);
  process.exit(1);
});

export { generateCoupleRoute, amapRequest, getWeather, geocode, searchPOI, searchAround, getPOIDetail, planRoute, generateStaticMapURL };
