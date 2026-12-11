package com.zcunsoft.clklog.api.controllers;

import com.zcunsoft.clklog.api.models.bot.GetAiCrawlerPageRequest;
import com.zcunsoft.clklog.api.models.bot.GetBotEnginePageRequest;
import com.zcunsoft.clklog.api.models.bot.GetBotIpDetailRequest;
import com.zcunsoft.clklog.api.models.channel.GetChannelDetailResponse;
import com.zcunsoft.clklog.api.models.device.GetDeviceDetailResponse;
import com.zcunsoft.clklog.api.models.searchword.GetSearchWordDetailResponse;
import com.zcunsoft.clklog.api.models.sourcewebsite.GetSourceWebsiteDetailPageResponse;
import com.zcunsoft.clklog.api.models.trend.FlowDetail;
import com.zcunsoft.clklog.api.models.trend.GetFlowTrendDetailResponse;
import com.zcunsoft.clklog.api.models.uservisit.BaseUserVisit;
import com.zcunsoft.clklog.api.models.visitor.GetVisitorDetailResponse;
import com.zcunsoft.clklog.api.poi.DownloadRequest;
import com.zcunsoft.clklog.api.poi.ExcelExportUtils;
import com.zcunsoft.clklog.api.services.IBotReportService;
import com.zcunsoft.clklog.api.services.IExportReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

import javax.annotation.Resource;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestController
@RequestMapping(path = "download")
@Tag(name = "下载", description = "下载")
public class DownloadController {

    private final Logger logger = LoggerFactory.getLogger(this.getClass());

    @Resource
    IExportReportService exportReportService;

    @Resource
    IBotReportService botReportService;

    @Operation(summary = "下载搜索引擎抓取页面")
    @RequestMapping(path = "/exportEnginePageDetail", method = RequestMethod.POST)
    public void exportEnginePageDetail(@RequestBody GetBotEnginePageRequest pageRequest, HttpServletRequest request, HttpServletResponse response) {
        try {
            List<List<String>> rows = botReportService.getBotEnginePageExportRows(pageRequest);
            List<String> headers = Arrays.asList("序号", "页面标题", "页面地址", "搜索引擎", "总抓取次数", "最后抓取时间");
            ExcelExportUtils.exportGenericDetail(headers, rows, "搜索引擎抓取页面", request, response);
        } catch (Exception e) {
            logger.error("导出搜索引擎抓取页面失败", e);
            writeJsonError(response, e.getMessage());
        }
    }

    @Operation(summary = "下载AI爬虫抓取页面")
    @RequestMapping(path = "/exportAiPageDetail", method = RequestMethod.POST)
    public void exportAiPageDetail(@RequestBody GetAiCrawlerPageRequest pageRequest, HttpServletRequest request, HttpServletResponse response) {
        try {
            List<List<String>> rows = botReportService.getAiCrawlerPageExportRows(pageRequest);
            List<String> headers = Arrays.asList("序号", "页面标题", "页面地址", "AI爬虫", "总抓取次数", "最后抓取时间");
            ExcelExportUtils.exportGenericDetail(headers, rows, "AI爬虫抓取页面", request, response);
        } catch (Exception e) {
            logger.error("导出AI爬虫抓取页面失败", e);
            writeJsonError(response, e.getMessage());
        }
    }

    @Operation(summary = "下载机器人IP明细")
    @RequestMapping(path = "/exportBotIpDetail", method = RequestMethod.POST)
    public void exportBotIpDetail(@RequestBody GetBotIpDetailRequest pageRequest, HttpServletRequest request, HttpServletResponse response) {
        try {
            List<List<String>> rows = botReportService.getBotIpDetailExportRows(pageRequest);
            List<String> headers = Arrays.asList("序号", "IP", "地域", "分类", "UA归属", "命中原因", "浏览量", "访问次数", "平均访问页数", "平均访问时长", "最后访问时间");
            ExcelExportUtils.exportGenericDetail(headers, rows, "机器人IP明细", request, response);
        } catch (Exception e) {
            logger.error("导出机器人IP明细失败", e);
            writeJsonError(response, e.getMessage());
        }
    }

    /** 导出被拦截或失败时以 JSON 返回错误信息，前端按响应类型区分文件与错误. */
    private void writeJsonError(HttpServletResponse response, String msg) {
        try {
            response.setCharacterEncoding("UTF-8");
            response.setContentType("application/json;charset=UTF-8");
            String safeMsg = msg == null ? "导出失败" : msg.replace("\"", "'");
            response.getWriter().write("{\"code\":1,\"msg\":\"" + safeMsg + "\"}");
        } catch (Exception ex) {
            logger.error("写导出错误响应失败", ex);
        }
    }

    @Operation(summary = "下载流量趋势分析")
    @RequestMapping(path = "/exportFlowTrendDetail", method = RequestMethod.POST)
    public void exportFlowTrendDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetFlowTrendDetailResponse getFlowTrendDetailResponse = exportReportService.getFlowTrendDetail(downloadRequest);
    	try {
    		ExcelExportUtils.exportFlowTrendDetail(getFlowTrendDetailResponse.getData().getDetail(),getFlowTrendDetailResponse.getData().getTotal(),downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载搜索词分析")
    @RequestMapping(path = "/exportSearchWordDetail", method = RequestMethod.POST)
    public void exportSearchWordDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetSearchWordDetailResponse getSearchWordDetailResponse = exportReportService.getSearchWordDetail(downloadRequest);
    	try {
    		ExcelExportUtils.exportSearchWordDetail(getSearchWordDetailResponse.getData().getRows(),downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载地域分析")
    @RequestMapping(path = "/exportAreaDetail", method = RequestMethod.POST)
    public void exportAreaDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	List<FlowDetail> areaDetailList = exportReportService.getAreaDetailList(downloadRequest);
    	FlowDetail totalAreaDetail = exportReportService.getAreaDetailTotal(downloadRequest);
    	try {
    		ExcelExportUtils.exportAreaDetail(areaDetailList,totalAreaDetail,downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载受访页面分析")
    @RequestMapping(path = "/exportVisitUriDetail", method = RequestMethod.POST)
    public void exportVisitUriDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	List<FlowDetail> dataList = exportReportService.getVisitUriDetailList(downloadRequest);
    	FlowDetail totalData = exportReportService.getVisitUriTotal(downloadRequest);
    	try {
    		ExcelExportUtils.exportVisitUriDetail(dataList,totalData,downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载来源网站分析")
    @RequestMapping(path = "/exportSourceWebsiteDetail", method = RequestMethod.POST)
    public void exportSourceWebSiteDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetSourceWebsiteDetailPageResponse getSourceWebsiteDetailPageResponse = exportReportService.getSourceWebSiteDetail(downloadRequest);
    	try {
    		ExcelExportUtils.exportSourceWebSiteDetail(getSourceWebsiteDetailPageResponse.getData().getRows(),getSourceWebsiteDetailPageResponse.getData().getSummary(),downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载新老访客分析")
    @RequestMapping(path = "/exportVisitorDetail", method = RequestMethod.POST)
    public void exportVisitorDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetVisitorDetailResponse getVisitorDetailResponse = exportReportService.getVisitorDetail(downloadRequest);
    	FlowDetail totalData = exportReportService.getVisitorTotal(downloadRequest);
    	try {
    		ExcelExportUtils.exportVisitorDetail(getVisitorDetailResponse.getData(),totalData,downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载设备分析")
    @RequestMapping(path = "/exportDeviceDetail", method = RequestMethod.POST)
    public void exportDeviceDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetDeviceDetailResponse getDeviceDetailResponse = exportReportService.getDeviceDetail(downloadRequest);
    	try {
    		ExcelExportUtils.exportDeviceDetail(getDeviceDetailResponse.getData(),downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载渠道分析")
    @RequestMapping(path = "/exportChannelDetail", method = RequestMethod.POST)
    public void exportChannelDetail(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	GetChannelDetailResponse getChannelDetailResponse = exportReportService.getChannelDetail(downloadRequest);
    	try {
    		ExcelExportUtils.exportChannelDetail(getChannelDetailResponse.getData(),downloadRequest.getCols(), request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    @Operation(summary = "下载用户行为分析")
    @RequestMapping(path = "/exportVisitorList", method = RequestMethod.POST)
    public void exportVisitorList(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	List<FlowDetail> detailList =  exportReportService.getVisitorList(downloadRequest);
    	FlowDetail total = exportReportService.getVisitorTotal(downloadRequest);
    	try {
    		ExcelExportUtils.exportVisitorList(detailList,total, downloadRequest.getCols(),request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
    
    
    @Operation(summary = "下载用户忠诚度分析")
    @RequestMapping(path = "/exportVisitor", method = RequestMethod.POST)
    public void exportVisitor(@RequestBody DownloadRequest downloadRequest, HttpServletRequest request,HttpServletResponse respones) {
    	List<BaseUserVisit> pvList =  exportReportService.getUserPv(downloadRequest);
    	List<BaseUserVisit> visitList =  exportReportService.getUserVisit(downloadRequest);
    	List<BaseUserVisit> visitTimeList =  exportReportService.getUserVisitTime(downloadRequest);
    	try {
    		ExcelExportUtils.exportVisitorList(pvList,visitList,visitTimeList,request,respones);
        } catch (Exception e) {
            logger.error("导出下载文件失败", e);
        }
    }
}
