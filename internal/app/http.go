package app

import (
	"context"
	"fmt"

	"github.com/ilaziness/orange-tv/internal/audit"
	"github.com/ilaziness/orange-tv/internal/collect"
	httphandler "github.com/ilaziness/orange-tv/internal/handler/http"
	adminhandler "github.com/ilaziness/orange-tv/internal/handler/http/admin"
	clienthandler "github.com/ilaziness/orange-tv/internal/handler/http/client"
	openhandler "github.com/ilaziness/orange-tv/internal/handler/http/open"
	seohandler "github.com/ilaziness/orange-tv/internal/handler/http/seo"
	"github.com/ilaziness/orange-tv/internal/health"
	"github.com/ilaziness/orange-tv/internal/logger"
	httpmiddleware "github.com/ilaziness/orange-tv/internal/middleware/http"
	"github.com/ilaziness/orange-tv/internal/repository"
	"github.com/ilaziness/orange-tv/internal/router"
	"github.com/ilaziness/orange-tv/internal/scheduler"
	"github.com/ilaziness/orange-tv/internal/server"
	"github.com/ilaziness/orange-tv/internal/service"
	adminsvc "github.com/ilaziness/orange-tv/internal/service/admin"
	clientsvc "github.com/ilaziness/orange-tv/internal/service/client"
	opensvc "github.com/ilaziness/orange-tv/internal/service/open"
	seosvc "github.com/ilaziness/orange-tv/internal/service/seo"
	"github.com/ilaziness/orange-tv/pkg/captcha"
	"github.com/ilaziness/orange-tv/pkg/payment"
	_ "github.com/ilaziness/orange-tv/pkg/payment/drivers"
)

func (a *App) wireHTTP() error {
	if !a.cfg.HTTP.Enabled {
		return nil
	}

	healthHandler := httphandler.NewHealthHandler(a.cfg)
	healthHandler.AddChecker(health.NewDatabaseChecker(a.db))

	handlers, err := router.NewHandlers(healthHandler)
	if err != nil {
		return err
	}
	handlers.InternalServiceKey = a.cfg.HTTP.InternalServiceKey
	// 未配置 jwt.secret 时全局不挂 JWTAuth。
	// 配置 secret 后 jwtMgr 非 nil，admin 业务路由 RequireSuperAdmin 生效。
	handlers.RequireAdminAuth = a.jwtMgr != nil

	adminRepo := repository.NewAdminRepo(a.db)
	categoryRepo := repository.NewCategoryRepo(a.db)
	videoRepo := repository.NewVideoRepo(a.db)
	metaRepo := repository.NewMetadataRepo(a.db)
	playRepo := repository.NewPlayRepo(a.db)
	liveTVRepo := repository.NewLiveTVRepo(a.db)
	collectRepo := repository.NewCollectRepo(a.db)
	settingsRepo := repository.NewSettingsRepo(a.db)
	logRepo := repository.NewLogRepo(a.db)
	userFeatureRepo := repository.NewUserFeatureRepo(a.db)
	commentRepo := repository.NewCommentRepo(a.db)
	adRepo := repository.NewAdRepo(a.db)
	liveRepo := repository.NewLiveRepo(a.db)

	sharedSettingsSvc := service.NewSettingsService(settingsRepo, a.cache, a.log)

	handlers.LiveTVFeature = httpmiddleware.LiveTVFeatureMiddleware(sharedSettingsSvc, a.log)
	handlers.LiveFeature = httpmiddleware.LiveFeatureMiddleware(sharedSettingsSvc, a.log)

	recorder := audit.NewRecorder(logRepo, a.log)

	// 验证码服务：登录/注册默认行为验证码（NewGo）；切换图像码时改为 captcha.NewPNG(...)。
	// 配置了 Cache 时共享存储；未配置时 NewGo 内部降级为进程内 TTL store。
	var captchaOpts []captcha.GoOption
	if a.cfg.Cache.Enabled && a.pkgCache != nil {
		captchaOpts = append(captchaOpts, captcha.WithGoCache(a.pkgCache))
	}
	captchaSvc, err := captcha.NewGo(captchaOpts...)
	if err != nil {
		return fmt.Errorf("wire http: captcha: %w", err)
	}

	authSvc := adminsvc.NewAuthService(adminRepo, a.jwtMgr, a.cfg, recorder, captchaSvc, a.log)
	adminCategorySvc := adminsvc.NewCategoryService(categoryRepo, a.cache, a.log)
	adminMetaSvc := adminsvc.NewMetadataService(metaRepo, a.log)
	adminPlaySvc := adminsvc.NewPlayService(playRepo, videoRepo, a.log)
	adminVideoSvc := adminsvc.NewVideoService(videoRepo, categoryRepo, metaRepo, playRepo, a.cache, a.log)
	adminLiveSvc := adminsvc.NewLiveTVService(liveTVRepo, a.cache, sharedSettingsSvc, a.log)
	adminCommentSvc := adminsvc.NewCommentService(commentRepo, a.log)
	collectEngine := collect.NewEngine(collectRepo, videoRepo, categoryRepo, metaRepo, playRepo, a.log)
	adminCollectSvc := adminsvc.NewCollectService(collectRepo, playRepo, categoryRepo, collectEngine, a.log, a.cache)
	pay := payment.New()
	paymentResolver := service.NewPaymentResolver(sharedSettingsSvc, pay, a.log)
	adminSettingsSvc := adminsvc.NewSettingsService(sharedSettingsSvc, paymentResolver, liveRepo, a.log)
	clientSettingsSvc := clientsvc.NewClientSettingsService(sharedSettingsSvc)
	adminLogSvc := adminsvc.NewLogService(logRepo, a.log, a.cfg.Log.Filename)
	adminMgmtSvc := adminsvc.NewManagementService(adminRepo, videoRepo, userFeatureRepo, recorder, a.log)
	adminDataSvc := adminsvc.NewDataService(a.db, a.cfg, logRepo, a.log)

	mediaRepo := repository.NewMediaRepo(a.db)
	storageResolver := service.NewStorageResolver(sharedSettingsSvc, a.log)
	mediaUploader := service.NewMediaUploader(storageResolver, mediaRepo, a.log)
	adminMediaSvc := adminsvc.NewMediaService(mediaUploader, storageResolver, mediaRepo, a.log)
	clientMediaSvc := clientsvc.NewMediaService(mediaUploader)

	clientCategorySvc := clientsvc.NewCategoryService(categoryRepo, a.cache, a.log)
	clientVideoSvc := clientsvc.NewVideoService(videoRepo, metaRepo, playRepo, a.cache, a.log)
	clientLiveSvc := clientsvc.NewLiveTVService(liveTVRepo, a.cache, a.log)
	clientLiveProxySvc := clientsvc.NewLiveTVProxyService(clientLiveSvc, a.log)

	liveHTTP := service.NewLiveHTTPClient()
	adminUserLiveSvc := adminsvc.NewLiveService(liveRepo, sharedSettingsSvc, a.locker, liveHTTP, a.log)
	clientUserLiveSvc := clientsvc.NewLiveService(liveRepo, sharedSettingsSvc, a.locker, liveHTTP, a.log)
	clientUserSvc := clientsvc.NewUserService(adminRepo, userFeatureRepo, videoRepo, categoryRepo, liveRepo, a.jwtMgr, a.cfg.JWT.AccessTokenTTL, a.cfg.JWT.RefreshTokenTTL, sharedSettingsSvc, a.locker, captchaSvc, a.log)
	clientBannerSvc := clientsvc.NewBannerService(userFeatureRepo, a.log)
	adminAdSvc := adminsvc.NewAdService(adRepo, a.log)
	clientAdSvc := clientsvc.NewAdService(adRepo, a.log)

	openResourceSvc := opensvc.NewResourceService(settingsRepo, videoRepo, metaRepo, playRepo, categoryRepo, a.cache, a.log)

	handlers.AuthService = authSvc
	handlers.AdminAuth = adminhandler.NewAuthHandler(authSvc)
	handlers.AdminCategory = adminhandler.NewCategoryHandler(adminCategorySvc)
	handlers.AdminVideo = adminhandler.NewVideoHandler(adminVideoSvc)
	handlers.AdminMetadata = adminhandler.NewMetadataHandler(adminMetaSvc)
	handlers.AdminPlay = adminhandler.NewPlayHandler(adminPlaySvc)
	handlers.AdminLiveTV = adminhandler.NewLiveTVHandler(adminLiveSvc)
	handlers.AdminComment = adminhandler.NewCommentHandler(adminCommentSvc, recorder)
	handlers.AdminCollect = adminhandler.NewCollectHandler(adminCollectSvc)
	handlers.AdminSettings = adminhandler.NewSettingsHandler(adminSettingsSvc, recorder)
	handlers.AdminLog = adminhandler.NewLogHandler(adminLogSvc)
	handlers.AdminMgmt = adminhandler.NewManagementHandler(adminMgmtSvc)
	handlers.AdminData = adminhandler.NewDataHandler(adminDataSvc)
	handlers.AdminAd = adminhandler.NewAdHandler(adminAdSvc)
	handlers.AdminMedia = adminhandler.NewMediaHandler(adminMediaSvc)
	handlers.AdminLive = adminhandler.NewLiveHandler(adminUserLiveSvc)

	handlers.ClientCategory = clienthandler.NewCategoryHandler(clientCategorySvc)
	handlers.ClientVideo = clienthandler.NewVideoHandler(clientVideoSvc)
	handlers.ClientLiveTV = clienthandler.NewLiveTVHandler(clientLiveSvc, clientLiveProxySvc)
	handlers.ClientLive = clienthandler.NewLiveHandler(clientUserLiveSvc)
	handlers.ClientSettings = clienthandler.NewSettingsHandler(clientSettingsSvc)
	handlers.ClientUser = clienthandler.NewUserHandler(clientUserSvc)
	handlers.ClientBanner = clienthandler.NewBannerHandler(clientBannerSvc)
	handlers.ClientAd = clienthandler.NewAdHandler(clientAdSvc)
	handlers.ClientMedia = clienthandler.NewMediaHandler(clientMediaSvc)
	handlers.OpenResource = openhandler.NewResourceHandler(openResourceSvc)
	openLiveSvc := opensvc.NewLiveHookService(liveRepo, sharedSettingsSvc, a.log)
	handlers.OpenLive = openhandler.NewLiveHandler(openLiveSvc)

	seoSvc := seosvc.NewService(sharedSettingsSvc, videoRepo, a.cache, a.log)
	handlers.SEO = seohandler.NewHandler(seoSvc, a.log)

	// ── scheduler ──────────────────────────────────────────────────────────
	sched := scheduler.NewScheduler(a.redisClient)
	sched.Register(scheduler.NewCollectJob(collectRepo, adminCollectSvc.RunScheduledJob))

	a.addHook(Hook{
		Name: "scheduler",
		OnStart: func(ctx context.Context) error {
			return sched.Start(ctx)
		},
		OnStop: func(ctx context.Context) error {
			return sched.Stop(ctx)
		},
	})

	// Access logs (gin request logs) go to stdout only so they don't clutter
	// the application log file. Business/recovery logs still use a.log.
	accessLogger := logger.NewStdoutLogger(a.cfg.Log.Level)
	httpServer, err := server.NewHTTPServer(a.cfg, a.log, accessLogger, handlers, a.metrics, a.jwtMgr)
	if err != nil {
		return err
	}
	a.httpServer = httpServer
	return nil
}
