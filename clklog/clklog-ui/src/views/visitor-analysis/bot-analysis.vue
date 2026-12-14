<template>
  <div class="bot-analysis-page">
    <div class="bot-filter-bar">
      <div class="radio-com">
        <span class="radio-com-label">时间：</span>
        <el-radio-group v-model="timeFlag" class="radio-com-el" @change="handleTimeChange">
          <el-radio label="today">今日</el-radio>
          <el-radio label="week">本周</el-radio>
          <el-radio label="month">本月</el-radio>
        </el-radio-group>
      </div>
      <el-date-picker
        v-model="dateRange"
        type="daterange"
        size="small"
        unlink-panels
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        value-format="YYYY-MM-DD"
        :clearable="false"
        :shortcuts="dateShortcuts"
        class="filter-date"
        @change="handleDateChange"
      />
    </div>
    <div class="public-block">
      <!-- 流量概览 -->
      <div class="block-line">
        <div class="block-main public-hoverItem overview-card">
          <div class="block-head" style="margin-bottom: 0px">
            <div class="block-title">流量概览</div>
          </div>
          <div class="bid-list-page">
            <div class="bid-list-header">
              <div class="header-name w156"></div>
              <div class="header-name w156">
                浏览量(PV)
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.pv" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
              <div class="header-name w156">
                访问次数
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.visitCount" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
              <div class="header-name w156">
                访客数
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.uv" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
              <div class="header-name w156">
                IP数
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.ip" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
              <div class="header-name w156">
                平均访问页数
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.avgPv" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
              <div class="header-name w156">
                平均访问时长
                <div class="parentPosition">
                  <el-popover placement="bottom-start" width="200" trigger="hover" class="popImg">
                    <div v-html="$sharedText.avgVisitTime" style="padding: 5px; font-size: 12px"></div>
                    <template #reference>
                      <img class="icon-question" src="@/assets/images/question.png" alt="" />
                    </template>
                  </el-popover>
                </div>
              </div>
            </div>
            <div class="bid-list-record">
              <div class="bid-list-item w157"><p>机器人</p></div>
              <div class="bid-list-item w158"><p>{{ botRow.pv || "--" }}</p></div>
              <div class="bid-list-item w158"><p>{{ botRow.visitCount || "--" }}</p></div>
              <div class="bid-list-item w158"><p>{{ botRow.uv || "--" }}</p></div>
              <div class="bid-list-item w158"><p>{{ botRow.ipCount || "--" }}</p></div>
              <div class="bid-list-item w158"><p>{{ averageRulesEvent(botRow.avgPv) || "--" }}</p></div>
              <div class="bid-list-item w158"><p>{{ formatTimeFun(botRow.avgVisitTime) || "--" }}</p></div>
            </div>
            <div class="bid-list-record">
              <div class="bid-list-item w157"><p>真人</p></div>
              <div class="bid-list-item w159"><p>{{ humanRow.pv || "--" }}</p></div>
              <div class="bid-list-item w159"><p>{{ humanRow.visitCount || "--" }}</p></div>
              <div class="bid-list-item w159"><p>{{ humanRow.uv || "--" }}</p></div>
              <div class="bid-list-item w159"><p>{{ humanRow.ipCount || "--" }}</p></div>
              <div class="bid-list-item w159"><p>{{ averageRulesEvent(humanRow.avgPv) || "--" }}</p></div>
              <div class="bid-list-item w159"><p>{{ formatTimeFun(humanRow.avgVisitTime) || "--" }}</p></div>
            </div>
          </div>
        </div>
      </div>

      <!-- 机器人分类 / 地域分布 -->
      <div class="block-line">
        <div class="block-main public-hoverItem left chart-card">
          <div class="block-head">
            <div class="block-title">机器人分类</div>
            <el-radio-group v-model="categoryDisplayMode" size="small" class="area-mode-switch">
              <el-radio-button label="pie">饼图</el-radio-button>
              <el-radio-button label="list">列表</el-radio-button>
            </el-radio-group>
          </div>
          <div v-show="categoryDisplayMode === 'pie'" ref="categoryChart" class="chart-box" />
          <el-table
            v-show="categoryDisplayMode === 'list'"
            :data="categoryTableItems"
            size="small"
            border
            height="320"
            class="area-list-table"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }"
          >
            <el-table-column type="index" label="排序" width="70" align="center" />
            <el-table-column prop="categoryName" label="分类" :sortable="true" align="center" />
            <el-table-column prop="ipCount" label="IP数" :sortable="true" align="center" />
            <el-table-column prop="rateText" label="占比" :sortable="true" align="center" :sort-by="'ipCount'" />
          </el-table>
        </div>
        <div class="block-main public-hoverItem right chart-card">
          <div class="block-head">
            <div class="block-title">地域分布</div>
            <el-radio-group v-model="areaDisplayMode" size="small" class="area-mode-switch">
              <el-radio-button label="bar">柱状图</el-radio-button>
              <el-radio-button label="list">列表</el-radio-button>
            </el-radio-group>
          </div>
          <div v-show="areaDisplayMode === 'bar'" ref="barChart" class="chart-box" />
          <el-table
            v-show="areaDisplayMode === 'list'"
            :data="areaRegionItems"
            size="small"
            border
            height="320"
            class="area-list-table"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }"
          >
            <el-table-column type="index" label="排序" width="70" align="center" />
            <el-table-column prop="name" label="地域" :sortable="true" align="center" />
            <el-table-column prop="ipCount" label="IP数" :sortable="true" align="center" />
            <el-table-column prop="rateText" label="占比" :sortable="true" align="center" :sort-by="'ipCount'" />
          </el-table>
        </div>
      </div>

      <!-- 搜索引擎/AI爬虫 抓取页面数 vs IP数 -->
      <div class="block-line">
        <div class="block-main public-hoverItem left chart-card">
          <div class="block-head">
            <div class="block-title">搜索引擎分析</div>
            <el-radio-group v-model="engineDisplayMode" size="small" class="area-mode-switch">
              <el-radio-button label="bar">条形图</el-radio-button>
              <el-radio-button label="list">列表</el-radio-button>
            </el-radio-group>
          </div>
          <div v-show="engineDisplayMode === 'bar'" ref="engineChart" class="chart-box" />
          <el-table
            v-show="engineDisplayMode === 'list'"
            :data="engineTableItems"
            size="small"
            border
            height="320"
            class="area-list-table"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }"
          >
            <el-table-column type="index" label="排序" width="70" align="center" />
            <el-table-column prop="engineName" label="搜索引擎" :sortable="true" align="center" />
            <el-table-column prop="pageCount" label="抓取页面数" :sortable="true" align="center" />
            <el-table-column prop="ipCount" label="IP数" :sortable="true" align="center" />
            <el-table-column prop="rateText" label="占比" :sortable="true" align="center" :sort-by="'ipCount'" />
          </el-table>
        </div>
        <div class="block-main public-hoverItem right chart-card">
          <div class="block-head">
            <div class="block-title">搜索引擎抓取页面</div>
            <div class="table-filters">
              <el-select
                v-model="engineFilter"
                placeholder="搜索引擎 全部"
                size="small"
                clearable
                class="filter-select"
                @change="enginePageNum = 1; fetchEnginePages()"
              >
                <el-option label="全部" value="" />
                <el-option v-for="item in engineOptions" :key="item.engine" :label="item.engineName" :value="item.engine" />
              </el-select>
              <el-input
                v-model="urlKeyword"
                placeholder="请输入页面地址"
                size="small"
                clearable
                class="filter-input"
                @keyup.enter="enginePageNum = 1; fetchEnginePages()"
              >
                <template #append>
                  <el-button @click="enginePageNum = 1; fetchEnginePages()">
                    <el-icon><Search /></el-icon>
                  </el-button>
                </template>
              </el-input>
              <div class="btnEvent" @click="exportEnginePages">
                <el-icon style="padding-right: 3px; font-size: 14px"><Download /></el-icon>下载
              </div>
            </div>
          </div>
          <el-table :data="enginePageList" size="small" border style="width: 100%" :class="{ 'empty-full-height': !enginePageList.length }" :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }" :default-sort="{ prop: 'crawlCount', order: 'descending' }" @sort-change="onEngineSortChange">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="url" label="页面" min-width="200" sortable="custom">
              <template #default="scope">
                <div class="page-name">{{ scope.row.title }}</div>
                <div class="page-url">{{ scope.row.url }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="engines" label="搜索引擎" align="center" width="150" sortable="custom">
              <template #default="scope">
                <el-tooltip :content="scope.row.engines.join('、')" placement="top" effect="dark">
                  <div class="tag-clamp">
                    <el-tag
                      v-for="name in scope.row.engines"
                      :key="name"
                      size="small"
                      :color="tagColor(name)"
                      style="margin: 2px; border: none; color: #fff;"
                    >{{ name }}</el-tag>
                  </div>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column prop="crawlCount" label="总抓取次数" sortable="custom" align="center">
              <template #default="scope">
                <el-tooltip placement="top" effect="dark">
                  <template #content>
                    <div v-for="(item, i) in scope.row.engineCounts" :key="i">{{ item.engineName }}: {{ item.crawlCount }}</div>
                  </template>
                  <span class="crawl-count-cell">{{ scope.row.crawlCount }}</span>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column prop="lastCrawlTime" label="最后抓取时间" sortable="custom" align="center">
              <template #default="scope">{{ scope.row.lastCrawlTime || "--" }}</template>
            </el-table-column>
          </el-table>
          <el-pagination
            class="table-pagination ip-pagination"
            next-text="下一页"
            layout="total, prev, pager, next, jumper"
            :pager-count="5"
            :total="enginePageTotal"
            :page-size="enginePageSize"
            v-model:current-page="enginePageNum"
            @current-change="fetchEnginePages()"
          />
        </div>
      </div>
      <!-- 搜索引擎抓取页面 / AI爬虫抓取页面 -->
      <div class="block-line">
        <div class="block-main public-hoverItem left chart-card">
          <div class="block-head">
            <div class="block-title">AI爬虫分析</div>
            <el-radio-group v-model="aiDisplayMode" size="small" class="area-mode-switch">
              <el-radio-button label="bar">条形图</el-radio-button>
              <el-radio-button label="list">列表</el-radio-button>
            </el-radio-group>
          </div>
          <div v-show="aiDisplayMode === 'bar'" ref="aiChart" class="chart-box" />
          <el-table
            v-show="aiDisplayMode === 'list'"
            :data="aiTableItems"
            size="small"
            border
            height="320"
            class="area-list-table"
            :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }"
          >
            <el-table-column type="index" label="排序" width="70" align="center" />
            <el-table-column prop="sourceName" label="AI爬虫" :sortable="true" align="center" />
            <el-table-column prop="pageCount" label="抓取页面数" :sortable="true" align="center" />
            <el-table-column prop="ipCount" label="IP数" :sortable="true" align="center" />
            <el-table-column prop="rateText" label="占比" :sortable="true" align="center" :sort-by="'ipCount'" />
          </el-table>
        </div>
        <div class="block-main public-hoverItem right chart-card">
          <div class="block-head">
            <div class="block-title">AI爬虫抓取页面</div>
            <div class="table-filters">
              <el-select
                v-model="aiSourceFilter"
                placeholder="AI爬虫 全部"
                size="small"
                clearable
                class="filter-select"
                @change="aiPageNum = 1; fetchAiPages()"
              >
                <el-option label="全部" value="" />
                <el-option v-for="item in aiSourceOptions" :key="item.source" :label="item.sourceName" :value="item.source" />
              </el-select>
              <el-input
                v-model="aiUrlKeyword"
                placeholder="请输入页面地址"
                size="small"
                clearable
                class="filter-input"
                @keyup.enter="aiPageNum = 1; fetchAiPages()"
              >
                <template #append>
                  <el-button @click="aiPageNum = 1; fetchAiPages()">
                    <el-icon><Search /></el-icon>
                  </el-button>
                </template>
              </el-input>
              <div class="btnEvent" @click="exportAiPages">
                <el-icon style="padding-right: 3px; font-size: 14px"><Download /></el-icon>下载
              </div>
            </div>
          </div>
          <el-table :data="aiPageList" size="small" border style="width: 100%" :class="{ 'empty-full-height': !aiPageList.length }" :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }" :default-sort="{ prop: 'crawlCount', order: 'descending' }" @sort-change="onAiSortChange">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="url" label="页面" min-width="200" sortable="custom">
              <template #default="scope">
                <div class="page-name">{{ scope.row.title }}</div>
                <div class="page-url">{{ scope.row.url }}</div>
              </template>
            </el-table-column>
            <el-table-column prop="sources" label="AI爬虫" align="center" width="170" sortable="custom">
              <template #default="scope">
                <el-tooltip :content="scope.row.sources.join('、')" placement="top" effect="dark">
                  <div class="tag-clamp">
                    <el-tag
                      v-for="name in scope.row.sources"
                      :key="name"
                      size="small"
                      :color="tagColor(name)"
                      style="margin: 2px; border: none; color: #fff;"
                    >{{ name }}</el-tag>
                  </div>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column prop="crawlCount" label="总抓取次数" sortable="custom" align="center">
              <template #default="scope">
                <el-tooltip placement="top" effect="dark">
                  <template #content>
                    <div v-for="(item, i) in scope.row.sourceCounts" :key="i">{{ item.sourceName }}: {{ item.crawlCount }}</div>
                  </template>
                  <span class="crawl-count-cell">{{ scope.row.crawlCount }}</span>
                </el-tooltip>
              </template>
            </el-table-column>
            <el-table-column prop="lastCrawlTime" label="最后抓取时间" sortable="custom" align="center">
              <template #default="scope">{{ scope.row.lastCrawlTime || "--" }}</template>
            </el-table-column>
          </el-table>
          <el-pagination
            class="table-pagination ip-pagination"
            next-text="下一页"
            layout="total, prev, pager, next, jumper"
            :pager-count="5"
            :total="aiPageTotal"
            :page-size="aiPageSize"
            v-model:current-page="aiPageNum"
            @current-change="fetchAiPages()"
          />
        </div>
      </div>

      <!-- 机器人IP明细 -->
      <div class="block-line">
        <div class="block-main public-hoverItem overview-card">
          <div class="block-head">
            <div class="block-title">机器人IP明细</div>
            <div class="table-filters">
              <el-select
                v-model="categoryFilter"
                placeholder="全部分类"
                size="small"
                clearable
                class="filter-select"
                @change="ipPageNum = 1; fetchIpDetail()"
              >
                <el-option label="全部分类" value="" />
                <el-option v-for="item in categoryOptions" :key="item.botCategory" :label="item.categoryName" :value="item.botCategory" />
              </el-select>
              <el-select
                v-model="regionFilter"
                placeholder="全部地域"
                size="small"
                clearable
                filterable
                class="filter-select"
                @change="ipPageNum = 1; fetchIpDetail()"
              >
                <el-option label="全部地域" value="" />
                <el-option v-for="item in ipRegions" :key="item" :label="regionDisplay(item)" :value="item" />
              </el-select>
              <el-select
                v-model="hitReasonFilter"
                placeholder="全部命中原因"
                size="small"
                clearable
                class="filter-select"
                @change="ipPageNum = 1; fetchIpDetail()"
              >
                <el-option label="全部命中原因" value="" />
                <el-option v-for="item in reasonOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
              <el-input
                v-model="ipKeyword"
                placeholder="请输入机器人请求IP"
                size="small"
                clearable
                class="filter-input"
                @keyup.enter="ipPageNum = 1; fetchIpDetail()"
              >
                <template #append>
                  <el-button @click="ipPageNum = 1; fetchIpDetail()">
                    <el-icon><Search /></el-icon>
                  </el-button>
                </template>
              </el-input>
              <div class="btnEvent" @click="exportBotIpDetail">
                <el-icon style="padding-right: 3px; font-size: 14px"><Download /></el-icon>下载
              </div>
            </div>
          </div>
          <el-table :data="ipDetailList" size="small" border style="width: 100%" :header-cell-style="{ textAlign: 'center', background: '#f7fafe' }" :default-sort="{ prop: 'lastVisitTime', order: 'descending' }" @sort-change="onIpSortChange">
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column prop="ip" label="IP" sortable="custom" align="center" />
            <el-table-column prop="region" label="地域" sortable="custom" align="center">
              <template #default="scope">{{ regionDisplay(scope.row.country + " " + scope.row.province) }}</template>
            </el-table-column>
            <el-table-column prop="botCategory" label="分类" sortable="custom" align="center">
              <template #default="scope">{{ scope.row.categoryName }}</template>
            </el-table-column>
            <el-table-column prop="uaOwner" label="UA归属" sortable="custom" align="center">
              <template #default="scope">{{ scope.row.uaOwnerName || scope.row.uaOwner || "--" }}</template>
            </el-table-column>
            <el-table-column prop="hitReasons" label="命中原因" align="center">
              <template #default="scope">{{ scope.row.hitReasons || "--" }}</template>
            </el-table-column>
            <el-table-column prop="pv" label="浏览量" sortable="custom" align="center" />
            <el-table-column prop="visitCount" label="访问次数" sortable="custom" align="center" />
            <el-table-column prop="avgPv" label="平均访问页数" sortable="custom" align="center" />
            <el-table-column prop="avgVisitTime" label="平均访问时长" sortable="custom" align="center">
              <template #default="scope">{{ formatDuration(scope.row.avgVisitTime) }}</template>
            </el-table-column>
            <el-table-column prop="lastVisitTime" label="最后访问时间" sortable="custom" align="center" width="150">
              <template #default="scope">{{ scope.row.lastVisitTime || "--" }}</template>
            </el-table-column>
          </el-table>
          <el-pagination
            class="table-pagination ip-pagination"
            next-text="下一页"
            layout="total, sizes, prev, pager, next, jumper"
            :page-sizes="[10, 20, 30, 40]"
            :total="ipDetailTotal"
            :page-size="ipPageSize"
            v-model:current-page="ipPageNum"
            @size-change="handleIpSizeChange"
            @current-change="fetchIpDetail()"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { Search, Download } from '@element-plus/icons-vue'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useTrackingStore } from '@/stores/tracking'
import { formatTime } from '@/utils/format'
import { averageRules } from '@/utils/percent'
import {
  getBotOverviewApi,
  getBotCategoryApi,
  getBotAreaApi,
  getBotEngineSummaryApi,
  getBotEnginePagesApi,
  getBotIpDetailApi,
  getAiCrawlerSummaryApi,
  getAiCrawlerPagesApi,
} from '@/api/trackingapi/bot'
import {
  exportEnginePageDetailApi,
  exportAiPageDetailApi,
  exportBotIpDetailApi,
} from '@/api/trackingapi/download'
import { blobDownloads } from '@/utils/localDownloadUtil'

defineOptions({ name: 'BotAnalysis' })

// 饼图可选色值（机器人分类环形图，按数据顺序依次循环取色）
const PIE_COLORS = ['#2C7BE5', '#80B0EF', '#C4EBAD', '#85DEC8', '#FFF2CE', '#FFDE84']

const CATEGORY_NAMES: Record<string, string> = {
  search_engine: '搜索引擎',
  ai_crawler: 'AI爬虫',
  script_crawler: '脚本爬虫',
  headless_browser: '无头浏览器',
  other: '未知/可疑机器人',
}

// IP2LOCATION 部分国家返回两位码，此处映射为中文名
const COUNTRY_CODE_NAMES: Record<string, string> = {
  gb: '英国',
  us: '美国',
  jp: '日本',
  kr: '韩国',
  ru: '俄罗斯',
  de: '德国',
  fr: '法国',
  in: '印度',
}

const AI_SOURCE_NAMES: Record<string, string> = {
  meta: 'Meta',
  bytedance: '字节跳动',
  'reflection-ai': 'Reflection AI',
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  duckassist: 'DuckDuckGo AI',
  perplexity: 'Perplexity',
  deepseek: 'DeepSeek',
  youchat: 'You',
  commoncrawl: 'Common Crawl',
  amazon: 'Amazon',
  cohere: 'Cohere',
  iask: 'iAsk',
  mistral: 'Mistral',
  'applebot-extended': 'Applebot扩展',
}

const ENGINE_NAMES: Record<string, string> = {
  baidu: '百度',
  google: '谷歌',
  bing: '必应',
  sogou: '搜狗',
  qihoo360: '360搜索',
  yisou: '神马',
  yandex: 'Yandex',
  duckduckgo: 'DuckDuckGo',
  apple: '苹果',
  huawei: '华为',
  brave: 'Brave',
  other: '其他',
}

// 标签背景色板：按名称稳定散列取色，同名标签颜色固定；超过 8 个名字时循环取色
const TAG_PALETTE = [
  '#2C7BE5',
  '#5AB1EF',
  '#85DEC8',
  '#C4EBAD',
  '#FFDE84',
  '#FEB272',
  '#5DBAF7',
  '#80B0EF',
]

// 命中原因筛选选项：键与后端 BotDicts.REASON_NAMES 一致
const REASON_OPTIONS = [
  { value: 'ua_ai_crawler', label: 'AI爬虫UA' },
  { value: 'search_engine_ua', label: '搜索引擎UA' },
  { value: 'ua_script', label: '脚本特征' },
  { value: 'ua_headless', label: '无头浏览器' },
  { value: 'ua_blacklist', label: '浏览器黑名单' },
  { value: 'ua_device_class', label: '机器人设备特征' },
  { value: 'ua_agent_class', label: '机器人UA特征' },
  { value: 'ua_attack_payload', label: '攻击载荷' },
]

type ChartKey = 'categoryChart' | 'barChart' | 'engineChart' | 'aiChart'
type ChartInstance = ReturnType<typeof echarts.init>

interface DayQuery {
  projectName: string
  startTime: string
  endTime: string
  timeType: 'day'
}

interface OverviewRow {
  name: string
  pv: number
  visitCount: number
  uv: number
  ipCount: number
  avgPv: number
  avgVisitTime: number
}

interface CategoryRow {
  botCategory: string
  categoryName: string
  ipCount: number
  ipRatio?: number
}

interface AreaRow {
  region: string
  province: string
  country: string
  ipCount: number
  pv: number
  visitCount: number
}

interface AreaRegionItem {
  name: string
  ipCount: number
  isChina: boolean
  rateText: string
}

interface EngineSummaryRow {
  engine: string
  engineName: string
  pageCount: number
  ipCount: number
}

interface EngineTableItem {
  engineName: string
  pageCount: number
  ipCount: number
  rateText: string
}

interface AiSummaryRow {
  source: string
  sourceName: string
  pageCount: number
  ipCount: number
}

interface AiTableItem {
  sourceName: string
  pageCount: number
  ipCount: number
  rateText: string
}

interface NamedCount {
  engineName?: string
  sourceName?: string
  crawlCount?: number
}

interface EnginePageRow {
  title?: string
  url?: string
  engines: string[]
  engineCounts?: NamedCount[]
  crawlCount?: number
  lastCrawlTime?: string
}

interface AiPageRow {
  title?: string
  url?: string
  sources: string[]
  sourceCounts?: NamedCount[]
  crawlCount?: number
  lastCrawlTime?: string
}

interface IpDetailRow {
  ip?: string
  country: string
  province: string
  categoryName?: string
  uaOwnerName?: string
  uaOwner?: string
  hitReasons?: string
  pv?: number
  visitCount?: number
  avgPv?: number
  avgVisitTime?: number
  lastVisitTime?: string
}

interface ListResp<T> {
  list?: T[]
  total?: number
  totalIpCount?: number
  regions?: string[]
  bot?: Partial<OverviewRow>
  human?: Partial<OverviewRow>
}

interface TipItem {
  name?: string
  value?: number | string
  percent?: number
  marker?: string
  seriesName?: string
  dataIndex?: number
}

interface ExportBody {
  data?: Blob
}

interface SortChange {
  prop?: string
  order?: string | null
}

const EMPTY_OVERVIEW: OverviewRow = {
  name: '',
  pv: 0,
  visitCount: 0,
  uv: 0,
  ipCount: 0,
  avgPv: 0,
  avgVisitTime: 0,
}

const trackingStore = useTrackingStore()

const timeFlag = ref('today')
const dateRange = ref<string[]>([])
const categoryDisplayMode = ref('pie')
const areaDisplayMode = ref('bar')
const engineDisplayMode = ref('bar')
const aiDisplayMode = ref('bar')
// 日期快捷按钮：与趋势分析（filterBar）保持一致
const dateShortcuts = [
  {
    text: '近一周',
    value() {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 7)
      return [start, end]
    },
  },
  {
    text: '近一个月',
    value() {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 30)
      return [start, end]
    },
  },
  {
    text: '近三个月',
    value() {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 90)
      return [start, end]
    },
  },
  {
    text: '近六个月',
    value() {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 180)
      return [start, end]
    },
  },
  {
    text: '近一年',
    value() {
      const end = new Date()
      const start = new Date()
      start.setTime(start.getTime() - 3600 * 1000 * 24 * 365)
      return [start, end]
    },
  },
]
const filterBarParams = reactive({
  startTime: '',
  endTime: '',
})
const overviewRows = ref<OverviewRow[]>([])
const categoryList = ref<CategoryRow[]>([])
const categoryTotalIpCount = ref(0)
const areaList = ref<AreaRow[]>([])
const engineSummaryList = ref<EngineSummaryRow[]>([])
// 引擎抓取页面
const enginePageList = ref<EnginePageRow[]>([])
const enginePageTotal = ref(0)
const enginePageNum = ref(1)
const enginePageSize = ref(5)
const engineFilter = ref('')
const urlKeyword = ref('')
const engineSortField = ref('')
const engineSortOrder = ref('desc')
const aiSummaryList = ref<AiSummaryRow[]>([])
const aiPageList = ref<AiPageRow[]>([])
const aiPageTotal = ref(0)
const aiPageNum = ref(1)
const aiPageSize = ref(5)
const aiSourceFilter = ref('')
const aiUrlKeyword = ref('')
const aiSortField = ref('')
const aiSortOrder = ref('desc')
// 机器人IP明细
const ipDetailList = ref<IpDetailRow[]>([])
const ipDetailTotal = ref(0)
const ipPageNum = ref(1)
const ipPageSize = ref(10)
const categoryFilter = ref('')
const ipKeyword = ref('')
const regionFilter = ref('')
const hitReasonFilter = ref('')
const ipRegions = ref<string[]>([])
const ipSortField = ref('')
const ipSortOrder = ref('desc')

const categoryChart = ref<HTMLElement | null>(null)
const barChart = ref<HTMLElement | null>(null)
const engineChart = ref<HTMLElement | null>(null)
const aiChart = ref<HTMLElement | null>(null)
const charts: Record<ChartKey, ChartInstance | null> = {
  categoryChart: null,
  barChart: null,
  engineChart: null,
  aiChart: null,
}

const botRow = computed(() => overviewRows.value[0] ?? EMPTY_OVERVIEW)
const humanRow = computed(() => overviewRows.value[1] ?? EMPTY_OVERVIEW)
const commonParams = computed<DayQuery>(() => {
  // bot 聚合表按天统计，时间边界不做周/月扩展
  return {
    projectName: trackingStore.projectName,
    startTime: filterBarParams.startTime,
    endTime: filterBarParams.endTime,
    timeType: 'day',
  }
})
// 命中原因下拉选项
const reasonOptions = computed(() => REASON_OPTIONS)
const engineOptions = computed(() =>
  engineSummaryList.value.map((item) => ({
    engine: item.engine,
    engineName: engineLabel(item.engine, item.engineName),
  })),
)
const categoryOptions = computed(() =>
  categoryList.value.map((item) => ({
    botCategory: item.botCategory,
    categoryName: categoryLabel(item.botCategory, item.categoryName),
  })),
)
const aiSourceOptions = computed(() =>
  aiSummaryList.value.map((item) => ({
    source: item.source,
    sourceName: aiLabel(item.source, item.sourceName),
  })),
)
// 地域列表数据：国内按省份、海外按国家汇总，按 IP 数降序，占比以全部地域为分母
const areaRegionItems = computed(() => {
  const inChina = areaList.value
    .filter((x) => x.region === '国内')
    .map((x) => ({ name: x.province, ipCount: x.ipCount, isChina: true, rateText: '' }))
  const overseasMap: Record<string, AreaRegionItem> = {}
  areaList.value
    .filter((x) => x.region === '海外')
    .forEach((x) => {
      const countryName = COUNTRY_CODE_NAMES[x.country] || x.country
      const bucket = overseasMap[countryName]
      if (!bucket) {
        overseasMap[countryName] = { name: countryName, ipCount: 0, isChina: false, rateText: '' }
      }
      const target = overseasMap[countryName]
      if (target) target.ipCount += x.ipCount
    })
  const items = inChina.concat(Object.values(overseasMap)).sort((a, b) => b.ipCount - a.ipCount)
  const total = items.reduce((s, x) => s + x.ipCount, 0)
  items.forEach((x) => {
    x.rateText = total > 0 ? ((x.ipCount * 100.0) / total).toFixed(2) + '%' : '0.00%'
  })
  return items
})
// 分类列表数据：按 IP 数降序（接口已按 ip_count desc 返回），占比直接用接口的 ipRatio（两位小数）
const categoryTableItems = computed(() =>
  categoryList.value.map((x) => ({
    botCategory: x.botCategory,
    categoryName: categoryLabel(x.botCategory, x.categoryName),
    ipCount: x.ipCount,
    rateText: (x.ipRatio || 0) + '%',
  })),
)
// 搜索引擎汇总列表：按 IP 数降序 + 占比
const engineTableItems = computed(() => {
  const items: EngineTableItem[] = engineSummaryList.value
    .map((x) => ({
      engineName: engineLabel(x.engine, x.engineName),
      pageCount: x.pageCount,
      ipCount: x.ipCount,
      rateText: '',
    }))
    .sort((a, b) => b.ipCount - a.ipCount)
  const total = items.reduce((s2, x) => s2 + x.ipCount, 0)
  items.forEach((x) => {
    x.rateText = total > 0 ? ((x.ipCount * 100.0) / total).toFixed(2) + '%' : '0.00%'
  })
  return items
})
// AI爬虫汇总列表：按 IP 数降序 + 占比
const aiTableItems = computed(() => {
  const items: AiTableItem[] = aiSummaryList.value
    .map((x) => ({
      sourceName: aiLabel(x.source, x.sourceName),
      pageCount: x.pageCount,
      ipCount: x.ipCount,
      rateText: '',
    }))
    .sort((a, b) => b.ipCount - a.ipCount)
  const total = items.reduce((s2, x) => s2 + x.ipCount, 0)
  items.forEach((x) => {
    x.rateText = total > 0 ? ((x.ipCount * 100.0) / total).toFixed(2) + '%' : '0.00%'
  })
  return items
})

function categoryLabel(code: string, name?: string) {
  return name || CATEGORY_NAMES[code] || code
}

function engineLabel(key: string, name?: string) {
  return name || ENGINE_NAMES[key] || key
}

function aiSourceName(key: string) {
  return AI_SOURCE_NAMES[key] || key
}

function aiLabel(key: string, name?: string) {
  return name || aiSourceName(key)
}

function asParams(query: DayQuery, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...query, ...extra }
}

function fmt(d: Date) {
  const p2 = (n: number) => (n < 10 ? '0' + n : '' + n)
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())
}

function applyRange(start: string, end: string) {
  filterBarParams.startTime = start
  filterBarParams.endTime = end
  dateRange.value = [start, end]
}

function handleTimeChange(val: string | number | boolean | undefined) {
  const today = fmt(new Date())
  let start = today
  if (val === 'week') {
    const d = new Date()
    start = fmt(new Date(d.getTime() - ((d.getDay() + 6) % 7) * 86400000))
  } else if (val === 'month') {
    const d = new Date()
    start = fmt(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  applyRange(start, today)
}

function handleDateChange(val: unknown) {
  if (Array.isArray(val) && val.length === 2 && typeof val[0] === 'string' && typeof val[1] === 'string') {
    applyRange(val[0], val[1])
  }
}

// 地域展示：报表口径把解析不到的国家/省份写成 N/A，按级展示为「未知」（国家/省份两级）；筛选值保持原值
function regionDisplay(raw: string) {
  return String(raw || '')
    .split(' ')
    .map((part) => (part === 'N/A' ? '未知' : part))
    .join(' ')
}

function formatDuration(seconds?: number) {
  if (!seconds || seconds <= 0) {
    return '--'
  }
  const total = Math.round(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s)
}

function averageRulesEvent(num?: number | null) {
  return averageRules(num)
}

function formatTimeFun(val?: number) {
  if (!val || val <= 0) {
    return ''
  }
  return formatTime(Math.floor(val))
}

function tipList(raw: unknown): TipItem[] {
  if (Array.isArray(raw)) return raw as TipItem[]
  if (raw && typeof raw === 'object') return [raw as TipItem]
  return []
}

// 空数据占位：与 pieMarker 空状态一致，居中提示"暂无数据"
function setChartEmpty(chart: ChartInstance) {
  chart.setOption(
    {
      title: {
        text: '暂无数据',
        left: 'center',
        top: 'center',
        textStyle: { color: '#999', fontSize: 14, fontWeight: 'normal' },
      },
      series: [],
      legend: {},
      tooltip: { show: false },
    },
    { notMerge: true },
  )
}

function initCharts() {
  const mounts: Array<[ChartKey, HTMLElement | null]> = [
    ['categoryChart', categoryChart.value],
    ['barChart', barChart.value],
    ['engineChart', engineChart.value],
    ['aiChart', aiChart.value],
  ]
  mounts.forEach(([key, el]) => {
    if (el) charts[key] = echarts.init(el)
  })
}

function metricRow(name: string, data?: Partial<OverviewRow>): OverviewRow {
  return {
    name,
    pv: data?.pv || 0,
    visitCount: data?.visitCount || 0,
    uv: data?.uv || 0,
    ipCount: data?.ipCount || 0,
    avgPv: data?.avgPv || 0,
    avgVisitTime: data?.avgVisitTime || 0,
  }
}

function fetchOverview(params: DayQuery) {
  getBotOverviewApi(asParams(params)).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<never>
      overviewRows.value = [metricRow('机器人', data.bot), metricRow('真人', data.human)]
    }
  })
}

function fetchCategory(params: DayQuery) {
  getBotCategoryApi(asParams(params)).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<CategoryRow>
      categoryList.value = data.list || []
      categoryTotalIpCount.value = data.totalIpCount || 0
      renderCategoryChart()
    }
  })
}

function renderCategoryChart() {
  const chart = charts.categoryChart
  if (!chart) {
    return
  }
  if (!categoryList.value.length || !categoryTotalIpCount.value) {
    setChartEmpty(chart)
    return
  }
  const list = categoryList.value
  chart.setOption(
    {
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: (raw: unknown) => {
          const p = tipList(raw)[0]
          const percent = typeof p?.percent === 'number' ? p.percent.toFixed(2) : '0.00'
          return (p?.name || '') + '<br/>请求IP数: ' + String(p?.value ?? '') + '<br/>占比: ' + percent + '%'
        },
      },
      legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10 },
      title: {
        text: String(categoryTotalIpCount.value),
        subtext: '机器人请求IP数',
        left: 'center',
        top: '42%',
        textStyle: { fontSize: 22, color: '#303133' },
        subtextStyle: { fontSize: 12, color: '#909399' },
      },
      series: [
        {
          name: '机器人分类',
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['50%', '46%'],
          avoidLabelOverlap: true,
          label: { formatter: '{b} {d}%', fontSize: 12 },
          data: list.map((item, index) => ({
            name: categoryLabel(item.botCategory, item.categoryName),
            value: item.ipCount,
            itemStyle: { color: PIE_COLORS[index % PIE_COLORS.length] },
          })),
        },
      ],
    },
    true,
  )
}

function fetchArea(params: DayQuery) {
  getBotAreaApi(asParams(params)).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<AreaRow>
      const list = data.list || []
      const inChina = list.filter((x) => x.region === '国内')
      const overseas = list.filter((x) => x.region === '海外')
      inChina.sort((a, b) => b.ipCount - a.ipCount)
      overseas.sort((a, b) => b.ipCount - a.ipCount)
      areaList.value = inChina.concat(overseas)
      renderAreaBarChart()
    }
  })
}

function renderAreaBarChart() {
  const chart = charts.barChart
  if (!chart) {
    return
  }
  if (!areaList.value.length) {
    setChartEmpty(chart)
    return
  }
  // 国内按省份展示，海外按国家汇总展示
  const inChina = areaList.value
    .filter((x) => x.region === '国内')
    .sort((a, b) => b.ipCount - a.ipCount)
    .map((x) => ({ name: x.province, ipCount: x.ipCount, pv: x.pv, visitCount: x.visitCount }))
  const overseasMap: Record<string, { name: string; ipCount: number; pv: number; visitCount: number }> = {}
  areaList.value
    .filter((x) => x.region === '海外')
    .forEach((x) => {
      const countryName = COUNTRY_CODE_NAMES[x.country] || x.country
      const bucket = overseasMap[countryName]
      if (!bucket) {
        overseasMap[countryName] = { name: countryName, ipCount: 0, pv: 0, visitCount: 0 }
      }
      const target = overseasMap[countryName]
      if (target) {
        target.ipCount += x.ipCount
        target.pv += x.pv
        target.visitCount += x.visitCount
      }
    })
  const overseasItems = Object.values(overseasMap).sort((a, b) => b.ipCount - a.ipCount)
  // 类目过多时标签互相重叠，各取 IP 数 Top10 展示（精确数值见机器人IP明细）
  const chartItems = inChina.slice(0, 10).concat(overseasItems.slice(0, 10))
  const names = chartItems.map((x) => x.name)
  chart.setOption(
    {
      tooltip: { trigger: 'axis', confine: true },
      legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10 },
      grid: { left: 50, right: 16, top: 20, bottom: 56 },
      xAxis: { type: 'category', data: names, axisLabel: { interval: 0, rotate: 40, fontSize: 11 } },
      yAxis: { type: 'value' },
      series: [
        {
          name: '机器人IP数',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#85DEC8' },
          data: chartItems.map((x) => x.ipCount),
        },
        {
          name: '访问次数',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#C4EBAD' },
          data: chartItems.map((x) => x.visitCount),
        },
      ],
    },
    true,
  )
}

function fetchEngineSummary(params: DayQuery) {
  getBotEngineSummaryApi(asParams(params)).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<EngineSummaryRow>
      engineSummaryList.value = data.list || []
      renderEngineChart()
    }
  })
}

function renderEngineChart() {
  const chart = charts.engineChart
  if (!chart) {
    return
  }
  if (!engineSummaryList.value.length) {
    setChartEmpty(chart)
    return
  }
  const list = engineSummaryList.value
  const names = list.map((x) => engineLabel(x.engine, x.engineName))
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (raw: unknown) => {
          const params = tipList(raw)
          const first = params[0]
          const item = first == null ? undefined : list[first.dataIndex ?? -1]
          let html = item?.engineName || (first ? engineLabel('', first.name) : '')
          params.forEach((p) => {
            html += '<br/>' + (p.marker || '') + (p.seriesName || '') + ': ' + String(p.value ?? '')
          })
          return html
        },
      },
      legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10 },
      grid: { left: 10, right: 30, top: 20, bottom: 40, containLabel: true },
      yAxis: {
        type: 'category',
        data: names,
        inverse: true,
        axisLabel: {
          formatter: (v: string | number) => {
            const text = String(v)
            return text.length > 12 ? text.slice(0, 12) + '…' : text
          },
        },
      },
      xAxis: { type: 'value' },
      series: [
        {
          name: '抓取页面数',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#2C7BE5' },
          data: list.map((x) => x.pageCount),
        },
        {
          name: 'IP数',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#5AB1EF' },
          data: list.map((x) => x.ipCount),
        },
      ],
    },
    true,
  )
}

function tagColor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return TAG_PALETTE[hash % TAG_PALETTE.length] || TAG_PALETTE[0]
}

function fetchAiSummary(params: DayQuery) {
  getAiCrawlerSummaryApi(asParams(params)).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<AiSummaryRow>
      aiSummaryList.value = data.list || []
      renderAiSummaryChart()
    }
  })
}

function renderAiSummaryChart() {
  const chart = charts.aiChart
  if (!chart) {
    return
  }
  if (!aiSummaryList.value.length) {
    setChartEmpty(chart)
    return
  }
  const list = aiSummaryList.value
  chart.setOption(
    {
      tooltip: {
        trigger: 'axis',
        confine: true,
        formatter: (raw: unknown) => {
          const params = tipList(raw)
          const first = params[0]
          const item = first == null ? undefined : list[first.dataIndex ?? -1]
          let html = item?.sourceName || (first?.name ? aiLabel('', first.name) : '')
          params.forEach((p) => {
            html += '<br/>' + (p.marker || '') + (p.seriesName || '') + ': ' + String(p.value ?? '')
          })
          return html
        },
      },
      legend: { bottom: 0, icon: 'circle', itemWidth: 10, itemHeight: 10 },
      grid: { left: 10, right: 30, top: 20, bottom: 40, containLabel: true },
      yAxis: {
        type: 'category',
        data: list.map((x) => aiLabel(x.source, x.sourceName)),
        inverse: true,
        axisLabel: {
          formatter: (v: string | number) => {
            const text = String(v)
            return text.length > 12 ? text.slice(0, 12) + '…' : text
          },
        },
      },
      xAxis: { type: 'value' },
      series: [
        {
          name: '抓取页面数',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#85DEC8' },
          data: list.map((x) => x.pageCount),
        },
        {
          name: 'IP数',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#C4EBAD' },
          data: list.map((x) => x.ipCount),
        },
      ],
    },
    true,
  )
}

function fetchAiPages(paramsOverride?: DayQuery) {
  const params = asParams(paramsOverride ?? commonParams.value, {
    pageNum: aiPageNum.value,
    pageSize: aiPageSize.value,
    source: aiSourceFilter.value || '',
    urlKeyword: aiUrlKeyword.value || '',
    sortField: aiSortField.value || '',
    sortOrder: aiSortOrder.value || 'desc',
  })
  getAiCrawlerPagesApi(params).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<AiPageRow>
      aiPageList.value = data.list || []
      aiPageTotal.value = data.total || 0
    }
  })
}

function fetchEnginePages(paramsOverride?: DayQuery) {
  const params = asParams(paramsOverride ?? commonParams.value, {
    pageNum: enginePageNum.value,
    pageSize: enginePageSize.value,
    engine: engineFilter.value || '',
    urlKeyword: urlKeyword.value || '',
    sortField: engineSortField.value || '',
    sortOrder: engineSortOrder.value || 'desc',
  })
  getBotEnginePagesApi(params).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<EnginePageRow>
      enginePageList.value = data.list || []
      enginePageTotal.value = data.total || 0
    }
  })
}

// 导出抓取页面清单：走后端下载接口（xlsx），数据超过 5000 条时后端拦截并返回错误提示
function exportEnginePages() {
  const params = asParams(commonParams.value, {
    engine: engineFilter.value || '',
    urlKeyword: urlKeyword.value || '',
    sortField: engineSortField.value || '',
    sortOrder: engineSortOrder.value || 'desc',
  })
  exportEnginePageDetailApi(params).then((res) => {
    handleExportResponse(res as unknown as ExportBody, '搜索引擎抓取页面')
  })
}

function exportAiPages() {
  const params = asParams(commonParams.value, {
    source: aiSourceFilter.value || '',
    urlKeyword: aiUrlKeyword.value || '',
    sortField: aiSortField.value || '',
    sortOrder: aiSortOrder.value || 'desc',
  })
  exportAiPageDetailApi(params).then((res) => {
    handleExportResponse(res as unknown as ExportBody, 'AI爬虫抓取页面')
  })
}

function exportBotIpDetail() {
  const params = asParams(commonParams.value, {
    botCategory: categoryFilter.value || '',
    region: regionFilter.value || '',
    hitReason: hitReasonFilter.value || '',
    ipKeyword: ipKeyword.value || '',
    sortField: ipSortField.value || '',
    sortOrder: ipSortOrder.value || 'desc',
  })
  exportBotIpDetailApi(params).then((res) => {
    handleExportResponse(res as unknown as ExportBody, '机器人IP明细')
  })
}

function handleExportResponse(res: ExportBody, namePrefix: string) {
  // 后端拦截（数据超 5000 条等）返回 JSON 错误，与文件 blob 区分处理
  if (res.data && res.data.type && res.data.type.includes('json')) {
    res.data.text().then((t) => {
      let msg = '导出失败'
      try {
        const parsed = JSON.parse(t) as { msg?: string }
        msg = parsed.msg || msg
      } catch {
        // 保留默认提示
      }
      ElMessage.error(msg)
    })
    return
  }
  blobDownloads(
    res.data || '',
    namePrefix + '_' + (dateRange.value[0] || '') + '_' + (dateRange.value[1] || '') + '.xlsx',
  )
}

function handleIpSizeChange(val: number) {
  // 切换每页条数后回到第一页
  ipPageSize.value = val
  ipPageNum.value = 1
  fetchIpDetail()
}

function fetchIpDetail(paramsOverride?: DayQuery) {
  const params = asParams(paramsOverride ?? commonParams.value, {
    pageNum: ipPageNum.value,
    pageSize: ipPageSize.value,
    botCategory: categoryFilter.value || '',
    region: regionFilter.value || '',
    hitReason: hitReasonFilter.value || '',
    ipKeyword: ipKeyword.value || '',
    sortField: ipSortField.value || '',
    sortOrder: ipSortOrder.value || 'desc',
  })
  getBotIpDetailApi(params).then((res) => {
    if (res.code == 200 && res.data) {
      const data = res.data as ListResp<IpDetailRow>
      ipDetailList.value = data.list || []
      ipDetailTotal.value = data.total || 0
      ipRegions.value = data.regions || []
    }
  })
}

function onEngineSortChange(payload: SortChange) {
  engineSortField.value = payload.order ? payload.prop || '' : ''
  engineSortOrder.value = payload.order === 'ascending' ? 'asc' : 'desc'
  enginePageNum.value = 1
  fetchEnginePages()
}

function onAiSortChange(payload: SortChange) {
  aiSortField.value = payload.order ? payload.prop || '' : ''
  aiSortOrder.value = payload.order === 'ascending' ? 'asc' : 'desc'
  aiPageNum.value = 1
  fetchAiPages()
}

function onIpSortChange(payload: SortChange) {
  ipSortField.value = payload.order ? payload.prop || '' : ''
  ipSortOrder.value = payload.order === 'ascending' ? 'asc' : 'desc'
  ipPageNum.value = 1
  fetchIpDetail()
}

function onResize() {
  ;(Object.keys(charts) as ChartKey[]).forEach((key) => {
    charts[key]?.resize()
  })
}

watch(areaDisplayMode, (val) => {
  // 切换显示方式时容器尺寸可能变化，触发一次 resize
  nextTick(() => {
    if (val === 'bar' && charts.barChart) {
      charts.barChart.resize()
    }
  })
})
watch(categoryDisplayMode, (val) => {
  if (val === 'pie' && charts.categoryChart) {
    nextTick(() => charts.categoryChart?.resize())
  }
})
watch(engineDisplayMode, (val) => {
  if (val === 'bar' && charts.engineChart) {
    nextTick(() => charts.engineChart?.resize())
  }
})
watch(aiDisplayMode, (val) => {
  if (val === 'bar' && charts.aiChart) {
    nextTick(() => charts.aiChart?.resize())
  }
})
watch(commonParams, (val) => {
  fetchOverview(val)
  fetchCategory(val)
  fetchArea(val)
  fetchEngineSummary(val)
  fetchAiSummary(val)
  enginePageNum.value = 1
  fetchEnginePages({ ...val })
  aiPageNum.value = 1
  fetchAiPages({ ...val })
  ipPageNum.value = 1
  fetchIpDetail({ ...val })
})

onMounted(() => {
  window.addEventListener('resize', onResize)
  nextTick(() => {
    initCharts()
    // 筛选栏（子组件）先于本组件挂载即触发查询，数据可能先于图表就绪，补渲染一次
    renderCategoryChart()
    renderAreaBarChart()
    renderEngineChart()
    renderAiSummaryChart()
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  ;(Object.keys(charts) as ChartKey[]).forEach((key) => {
    if (charts[key]) {
      charts[key]?.dispose()
      charts[key] = null
    }
  })
})

const today = fmt(new Date())
applyRange(today, today)
</script>

<style lang="scss" scoped>
@import "@/styles/components/custom-select.scss";
.bot-analysis-page {
  // 顶部筛选栏：对齐数据概览 TopFilter 的白底/内边距/下边框样式
  .bot-filter-bar {
    position: sticky;
    top: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    padding: 15px 20px;
    background: #fff;
    border-bottom: 1px #eee solid;
    // 时间组边框左缘与下方卡片左缘对齐
    .radio-com {
      margin-left: 0;
    }
    .filter-date {
      margin-left: 16px;
      width: 280px;
    }
    .el-radio {
      margin-right: 12px;
    }
  }
  .block-line {
    box-sizing: border-box;
    margin: 20px 0;
    display: flex;
    justify-content: space-between;
    .left {
      width: 50%;
      margin-right: 10px;
    }
    .right {
      width: 50%;
      margin-left: 10px;
    }
  }
    .overview-card {
      // 通栏卡片（流量概览/机器人IP明细）：block-line 是 flex 容器，需显式占满宽度
      width: 100%;
      .block-head {
        margin-bottom: 0;
      }
      // 机器人IP明细：搜索框与表格之间留出间距（表格仅此卡片存在）
      .el-table {
        margin-top: 10px;
        // 表格四角圆角，overflow 裁掉表头背景的直角
        border-radius: 6px;
        overflow: hidden;
      }
    // 流量概览无边框行布局，样式对齐数据概览 FlowView
    .bid-list-page {
      display: flex;
      flex-direction: column;
      .bid-list-header {
        display: flex;
        margin-bottom: 12px;
        .header-name {
          width: 14%;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          // 问号图标不占布局宽度，标题文字单独居中，与下方数值列对齐
          .parentPosition {
            width: 0;
          }
          .icon-question {
            width: 11.44px;
            height: 11.44px;
            margin-left: 6px;
            cursor: pointer;
            position: absolute;
            transform: translate(0, -50%);
          }
        }

        .w156 {
          font-size: 15px;
          font-weight: 400;
          line-height: 16px;
          color: #4d4d4d;
        }
      }
      .bid-list-record {
        display: flex;
        margin-bottom: 11px;
        .bid-list-item1 {
          width: 14%;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: flex-start;
        }
        .bid-list-item {
          width: 14%;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .w157 {
          font-size: 13px;
          font-weight: 400;
          line-height: 14px;
          color: #4d4d4d;
        }
        // 机器人行统计数字：与数据概览页 .w158 一致（粗蓝色）；真人行 .w159 保持常规灰
        .w158 {
          font-size: 16px;
          font-weight: bold;
          color: #2c7be5;
          line-height: 17px;
        }
        .w159 {
          font-size: 15px;
          font-weight: 400;
          line-height: 16px;
          color: #4d4d4d;
        }
      }
    }
  }
  .chart-card {
    .chart-box {
      height: 320px;
      width: 100%;
    }
    // 引擎抓取页面/AI爬虫抓取页面：表格四角圆角，与机器人IP明细一致
    .el-table {
      border-radius: 6px;
      overflow: hidden;
      // 无数据时保持满页(10行)高度，不要塌缩成一行
      &.empty-full-height {
        min-height: 311px;
      }
    }
  }
  .block-head {
    .table-filters {
      display: flex;
      align-items: center;
      margin-left: auto;
      .filter-select {
        width: 160px;
        margin-right: 10px;
      }
      .filter-input {
        width: 240px;
      }
      // 下载按钮：样式对齐趋势分析页（filterBar .btnEvent），高度与搜索框(small)一致
      .btnEvent {
        cursor: pointer;
        width: 65px;
        height: 32px;
        color: #194580;
        border: 1px solid #d8e2ef;
        border-radius: 4px;
        font-size: 12px;
        line-height: 32px;
        text-align: center;
        margin-left: 8px;
      }
    }
    .area-mode-switch {
      margin-left: auto;
    }
  }
  // 4 个新增列表：与机器人IP明细一致的圆角
  .area-list-table {
    border-radius: 6px;
    overflow: hidden;
  }
  .tag-clamp {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-start;
    max-height: 48px;
    overflow: hidden;
    line-height: 22px;
    text-align: center;
  }
  .page-name {
    color: #303133;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .page-url {
    color: #909399;
    font-size: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .table-pagination {
    text-align: right;
    padding: 10px 0;
  }
  // 机器人IP明细分页：对齐趋势分析底部分页（共n条靠左，右侧每页条数/页码/跳页）
  .ip-pagination {
    position: relative;
    width: 100%;
    display: flex;
    justify-content: flex-end;
    :deep(.el-pagination__total) {
      position: absolute;
      left: 0;
    }
  }
}
</style>
