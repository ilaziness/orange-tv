// Package testutil provides shared test helpers.
package testutil

import (
	"context"
	"encoding/json"
	"io"
	"mime/multipart"

	"github.com/gin-gonic/gin"
	dto "github.com/ilaziness/orange-tv/internal/dto"
	admindto "github.com/ilaziness/orange-tv/internal/dto/admin"
	clientdto "github.com/ilaziness/orange-tv/internal/dto/client"
	opendto "github.com/ilaziness/orange-tv/internal/dto/open"
	adminhandler "github.com/ilaziness/orange-tv/internal/handler/http/admin"
	clienthandler "github.com/ilaziness/orange-tv/internal/handler/http/client"
	openhandler "github.com/ilaziness/orange-tv/internal/handler/http/open"
	seohandler "github.com/ilaziness/orange-tv/internal/handler/http/seo"
	"github.com/ilaziness/orange-tv/internal/model"
	adminsvc "github.com/ilaziness/orange-tv/internal/service/admin"
	opensvc "github.com/ilaziness/orange-tv/internal/service/open"
	seosvc "github.com/ilaziness/orange-tv/internal/service/seo"
	"go.uber.org/zap"
)

// BusinessHandlers holds no-op business handlers for route registration tests.
type BusinessHandlers struct {
	AuthService    adminsvc.AuthService
	AdminAuth      *adminhandler.AuthHandler
	AdminCategory  *adminhandler.CategoryHandler
	AdminVideo     *adminhandler.VideoHandler
	AdminMetadata  *adminhandler.MetadataHandler
	AdminPlay      *adminhandler.PlayHandler
	AdminLiveTV    *adminhandler.LiveTVHandler
	AdminComment   *adminhandler.CommentHandler
	AdminCollect   *adminhandler.CollectHandler
	AdminSettings  *adminhandler.SettingsHandler
	AdminLog       *adminhandler.LogHandler
	AdminMgmt      *adminhandler.ManagementHandler
	AdminData      *adminhandler.DataHandler
	AdminAd        *adminhandler.AdHandler
	AdminMedia     *adminhandler.MediaHandler
	AdminLive      *adminhandler.LiveHandler
	ClientCategory *clienthandler.CategoryHandler
	ClientVideo    *clienthandler.VideoHandler
	ClientLiveTV   *clienthandler.LiveTVHandler
	ClientLive     *clienthandler.LiveHandler
	ClientSettings *clienthandler.SettingsHandler
	ClientUser     *clienthandler.UserHandler
	ClientBanner   *clienthandler.BannerHandler
	ClientAd       *clienthandler.AdHandler
	ClientMedia    *clienthandler.MediaHandler
	LiveTVFeature  gin.HandlerFunc
	LiveFeature    gin.HandlerFunc
	OpenResource   *openhandler.ResourceHandler
	OpenLive       *openhandler.LiveHandler
	SEO            *seohandler.Handler
}

type authSvc struct{}

func (s authSvc) GenerateCaptcha(ctx context.Context, scene string) (*admindto.CaptchaResponse, error) {
	return &admindto.CaptchaResponse{}, nil
}
func (s authSvc) Login(ctx context.Context, req *admindto.LoginRequest, meta *adminsvc.LoginMeta) (*admindto.LoginResponse, error) {
	return &admindto.LoginResponse{}, nil
}
func (s authSvc) Profile(ctx context.Context, adminID uint32) (*admindto.Profile, error) {
	return &admindto.Profile{ID: adminID}, nil
}
func (s authSvc) EnsureSuperAdmin(ctx context.Context, adminID uint32) (*model.Admins, *model.UserGroups, error) {
	return &model.Admins{ID: adminID}, &model.UserGroups{Name: "super_admin"}, nil
}
func (s authSvc) UpdateProfile(ctx context.Context, adminID uint32, req *admindto.UpdateProfileRequest) (*admindto.Profile, error) {
	return &admindto.Profile{ID: adminID}, nil
}
func (s authSvc) ChangePassword(ctx context.Context, adminID uint32, req *admindto.ChangePasswordRequest) error {
	return nil
}

type adminCategorySvc struct{}

func (s adminCategorySvc) ListTree(ctx context.Context, onlyEnabled bool) ([]admindto.CategoryResponse, error) {
	return []admindto.CategoryResponse{}, nil
}
func (s adminCategorySvc) Create(ctx context.Context, req *admindto.CreateCategoryRequest) (*admindto.CategoryResponse, error) {
	return &admindto.CategoryResponse{}, nil
}
func (s adminCategorySvc) Update(ctx context.Context, id uint32, req *admindto.UpdateCategoryRequest) (*admindto.CategoryResponse, error) {
	return &admindto.CategoryResponse{ID: id}, nil
}
func (s adminCategorySvc) Delete(ctx context.Context, id uint32) error { return nil }

type adminVideoSvc struct{}

func (s adminVideoSvc) List(ctx context.Context, req *admindto.VideoListRequest) ([]admindto.VideoListItem, int, error) {
	return []admindto.VideoListItem{}, 0, nil
}
func (s adminVideoSvc) Get(ctx context.Context, id uint32) (*admindto.VideoDetailResponse, error) {
	return &admindto.VideoDetailResponse{ID: id}, nil
}
func (s adminVideoSvc) Create(ctx context.Context, req *admindto.CreateVideoRequest) (*admindto.VideoDetailResponse, error) {
	return &admindto.VideoDetailResponse{}, nil
}
func (s adminVideoSvc) Update(ctx context.Context, id uint32, req *admindto.UpdateVideoRequest) (*admindto.VideoDetailResponse, error) {
	return &admindto.VideoDetailResponse{ID: id}, nil
}
func (s adminVideoSvc) Delete(ctx context.Context, id uint32) error { return nil }

type adminMetadataSvc struct{}

func (s adminMetadataSvc) ListDirectors(ctx context.Context, req *admindto.NameSearchRequest) ([]admindto.NamedResponse, int, error) {
	return nil, 0, nil
}
func (s adminMetadataSvc) CreateDirector(ctx context.Context, req *admindto.CreateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{}, nil
}
func (s adminMetadataSvc) UpdateDirector(ctx context.Context, id uint32, req *admindto.UpdateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{ID: id}, nil
}
func (s adminMetadataSvc) DeleteDirector(ctx context.Context, id uint32) error { return nil }
func (s adminMetadataSvc) ListActors(ctx context.Context, req *admindto.NameSearchRequest) ([]admindto.NamedResponse, int, error) {
	return nil, 0, nil
}
func (s adminMetadataSvc) CreateActor(ctx context.Context, req *admindto.CreateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{}, nil
}
func (s adminMetadataSvc) UpdateActor(ctx context.Context, id uint32, req *admindto.UpdateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{ID: id}, nil
}
func (s adminMetadataSvc) DeleteActor(ctx context.Context, id uint32) error { return nil }
func (s adminMetadataSvc) ListTags(ctx context.Context, req *admindto.NameSearchRequest) ([]admindto.NamedResponse, int, error) {
	return nil, 0, nil
}
func (s adminMetadataSvc) CreateTag(ctx context.Context, req *admindto.CreateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{}, nil
}
func (s adminMetadataSvc) UpdateTag(ctx context.Context, id uint32, req *admindto.UpdateNamedRequest) (*admindto.NamedResponse, error) {
	return &admindto.NamedResponse{ID: id}, nil
}
func (s adminMetadataSvc) DeleteTag(ctx context.Context, id uint32) error { return nil }

type adminPlaySvc struct{}

func (s adminPlaySvc) ListSources(ctx context.Context) ([]admindto.PlaySourceResponse, error) {
	return nil, nil
}
func (s adminPlaySvc) CreateSource(ctx context.Context, req *admindto.CreatePlaySourceRequest) (*admindto.PlaySourceResponse, error) {
	return &admindto.PlaySourceResponse{}, nil
}
func (s adminPlaySvc) UpdateSource(ctx context.Context, id uint32, req *admindto.UpdatePlaySourceRequest) (*admindto.PlaySourceResponse, error) {
	return &admindto.PlaySourceResponse{ID: id}, nil
}
func (s adminPlaySvc) DeleteSource(ctx context.Context, id uint32) error { return nil }
func (s adminPlaySvc) ListEpisodes(ctx context.Context, req *admindto.PlayEpisodeListRequest) ([]admindto.PlayEpisodeResponse, int, error) {
	return nil, 0, nil
}
func (s adminPlaySvc) CreateEpisode(ctx context.Context, req *admindto.CreatePlayEpisodeRequest) (*admindto.PlayEpisodeResponse, error) {
	return &admindto.PlayEpisodeResponse{}, nil
}
func (s adminPlaySvc) UpdateEpisode(ctx context.Context, id uint32, req *admindto.UpdatePlayEpisodeRequest) (*admindto.PlayEpisodeResponse, error) {
	return &admindto.PlayEpisodeResponse{ID: id}, nil
}
func (s adminPlaySvc) DeleteEpisode(ctx context.Context, id uint32) error { return nil }
func (s adminPlaySvc) BatchUpdateEpisodeStatus(ctx context.Context, req *admindto.BatchUpdateEpisodeStatusRequest) (*admindto.BatchUpdateEpisodeStatusResponse, error) {
	return &admindto.BatchUpdateEpisodeStatusResponse{}, nil
}

type adminLiveSvc struct{}

func (s adminLiveSvc) List(ctx context.Context, req *admindto.LiveTVListRequest) ([]admindto.LiveTVChannelItem, int, error) {
	return nil, 0, nil
}
func (s adminLiveSvc) Create(ctx context.Context, req *admindto.CreateLiveTVRequest) (*admindto.LiveTVChannelItem, error) {
	return &admindto.LiveTVChannelItem{}, nil
}
func (s adminLiveSvc) Update(ctx context.Context, id uint32, req *admindto.UpdateLiveTVRequest) (*admindto.LiveTVChannelItem, error) {
	return &admindto.LiveTVChannelItem{ID: id}, nil
}
func (s adminLiveSvc) Delete(ctx context.Context, id uint32) error { return nil }
func (s adminLiveSvc) SyncFromSource(ctx context.Context, sourceURL string) (*admindto.LiveTVSyncResult, error) {
	return &admindto.LiveTVSyncResult{}, nil
}
func (s adminLiveSvc) GetSyncSourceURL(ctx context.Context) (string, error) {
	return "", nil
}
func (s adminLiveSvc) SaveSyncSourceURL(ctx context.Context, sourceURL string) error {
	return nil
}

type adminCommentSvc struct{}

func (s adminCommentSvc) List(ctx context.Context, req *admindto.CommentListRequest) ([]admindto.CommentListItem, int, error) {
	return nil, 0, nil
}
func (s adminCommentSvc) UpdateStatus(ctx context.Context, id uint32, req *admindto.UpdateCommentStatusRequest) error {
	return nil
}
func (s adminCommentSvc) Delete(ctx context.Context, id uint32) error { return nil }
func (s adminCommentSvc) GetParents(ctx context.Context, id uint32) ([]admindto.CommentParentItem, error) {
	return nil, nil
}

type adminCollectSvc struct{}

func (s adminCollectSvc) ListSources(ctx context.Context, req *admindto.CollectSourceListRequest) ([]admindto.CollectSourceItem, int, error) {
	return nil, 0, nil
}
func (s adminCollectSvc) CreateSource(ctx context.Context, req *admindto.CreateCollectSourceRequest) (*admindto.CollectSourceItem, error) {
	return &admindto.CollectSourceItem{}, nil
}
func (s adminCollectSvc) UpdateSource(ctx context.Context, id uint32, req *admindto.UpdateCollectSourceRequest) (*admindto.CollectSourceItem, error) {
	return &admindto.CollectSourceItem{ID: id}, nil
}
func (s adminCollectSvc) DeleteSource(ctx context.Context, id uint32) error { return nil }
func (s adminCollectSvc) ListCategories(ctx context.Context, sourceID uint32) ([]admindto.CollectCategoryMapItem, error) {
	return nil, nil
}
func (s adminCollectSvc) SetCategories(ctx context.Context, sourceID uint32, req *admindto.SetCollectCategoriesRequest) ([]admindto.CollectCategoryMapItem, error) {
	return nil, nil
}
func (s adminCollectSvc) ListLogs(ctx context.Context, req *admindto.CollectLogListRequest) ([]admindto.CollectLogItem, int, error) {
	return nil, 0, nil
}
func (s adminCollectSvc) FetchRemoteCategories(ctx context.Context, sourceID uint32) (*admindto.RemoteCategoryResponse, error) {
	return &admindto.RemoteCategoryResponse{}, nil
}
func (s adminCollectSvc) EnableSchedule(ctx context.Context, sourceID uint32) error  { return nil }
func (s adminCollectSvc) DisableSchedule(ctx context.Context, sourceID uint32) error { return nil }
func (s adminCollectSvc) CollectNow(ctx context.Context, sourceID uint32, req *admindto.CollectNowRequest) error {
	return nil
}
func (s adminCollectSvc) RunScheduledJob(source *model.CollectSources, dataRange string) error {
	return nil
}

type adminSettingsSvc struct{}

func (s adminSettingsSvc) Get(ctx context.Context, group string) (any, error) {
	return map[string]any{}, nil
}
func (s adminSettingsSvc) Update(ctx context.Context, group string, data json.RawMessage) (any, error) {
	return map[string]any{}, nil
}

type adminLogSvc struct{}

func (s adminLogSvc) ListSystemLogs(ctx context.Context, req *admindto.SystemLogListRequest) ([]admindto.SystemLogItem, int, error) {
	return nil, 0, nil
}
func (s adminLogSvc) ListAdminLoginLogs(ctx context.Context, req *admindto.AdminLoginLogListRequest) ([]admindto.AdminLoginLogItem, int, error) {
	return nil, 0, nil
}
func (s adminLogSvc) ListAppLogs(ctx context.Context, req *admindto.AppLogListRequest) (*admindto.AppLogListResponse, error) {
	return &admindto.AppLogListResponse{List: []admindto.AppLogItem{}, HasMore: false}, nil
}

type clientCategorySvc struct{}

func (s clientCategorySvc) ListTree(ctx context.Context) ([]clientdto.CategoryResponse, error) {
	return []clientdto.CategoryResponse{}, nil
}

type clientVideoSvc struct{}

func (s clientVideoSvc) List(ctx context.Context, req *clientdto.VideoListRequest) ([]clientdto.VideoListItem, int, error) {
	return nil, 0, nil
}
func (s clientVideoSvc) Search(ctx context.Context, req *clientdto.SearchRequest) ([]clientdto.VideoListItem, int, error) {
	return nil, 0, nil
}
func (s clientVideoSvc) Get(ctx context.Context, id uint32) (*clientdto.VideoDetailResponse, error) {
	return &clientdto.VideoDetailResponse{ID: id}, nil
}
func (s clientVideoSvc) Related(ctx context.Context, id uint32, limit int) ([]clientdto.VideoListItem, error) {
	return nil, nil
}
func (s clientVideoSvc) GetEpisode(ctx context.Context, videoID, episodeID uint32) (*clientdto.PlayEpisodeResponse, error) {
	return &clientdto.PlayEpisodeResponse{}, nil
}

type clientLiveSvc struct{}

func (s clientLiveSvc) List(ctx context.Context, req *clientdto.LiveTVListRequest) ([]clientdto.LiveTVChannelItem, int, error) {
	return nil, 0, nil
}

func (s clientLiveSvc) GetStreamURL(ctx context.Context, id uint32) (string, error) {
	return "", nil
}

type clientLiveProxySvc struct{}

func (s clientLiveProxySvc) Proxy(c *gin.Context, channelID uint32, segURL string) error { return nil }

type clientSettingsSvc struct{}

func (s clientSettingsSvc) GetByGroups(ctx context.Context, groups []string) (any, error) {
	return map[string]any{}, nil
}

type openResourceSvc struct{}

func (s openResourceSvc) Enabled(ctx context.Context) bool {
	return true
}
func (s openResourceSvc) ListVideos(ctx context.Context, page, pageSize int, dataRange, sourceName string) ([]opendto.VideoListItem, int, error) {
	return nil, 0, nil
}
func (s openResourceSvc) GetVideo(ctx context.Context, ids []uint32) ([]opendto.VideoDetailItem, error) {
	return nil, nil
}
func (s openResourceSvc) ListCategories(ctx context.Context) ([]opendto.CategoryItem, error) {
	return []opendto.CategoryItem{}, nil
}

// ===== Phase 5 stubs =====

type adminDataSvc struct{}

func (s adminDataSvc) Backup(ctx context.Context, w io.Writer, useNative bool) error { return nil }
func (s adminDataSvc) BatchUpdatePreview(ctx context.Context, req *admindto.BatchUpdatePreviewRequest) (int64, error) {
	return 0, nil
}
func (s adminDataSvc) BatchUpdateExecute(ctx context.Context, req *admindto.BatchUpdateExecuteRequest, adminID uint32, ip string) (int64, error) {
	return 0, nil
}

type adminMgmtSvc struct{}

func (s adminMgmtSvc) Dashboard(ctx context.Context) (*admindto.DashboardResponse, error) {
	return &admindto.DashboardResponse{}, nil
}
func (s adminMgmtSvc) BatchUpdatePublishStatus(ctx context.Context, req *admindto.BatchVideoRequest) (*admindto.BatchVideoResponse, error) {
	return &admindto.BatchVideoResponse{}, nil
}
func (s adminMgmtSvc) BatchDeleteVideos(ctx context.Context, req *admindto.BatchVideoRequest) (*admindto.BatchVideoResponse, error) {
	return &admindto.BatchVideoResponse{}, nil
}
func (s adminMgmtSvc) ListAdmins(ctx context.Context, req *admindto.AdminListRequest) ([]admindto.AdminItem, int, error) {
	return nil, 0, nil
}
func (s adminMgmtSvc) CreateAdmin(ctx context.Context, req *admindto.CreateAdminRequest) (*admindto.AdminItem, error) {
	return &admindto.AdminItem{}, nil
}
func (s adminMgmtSvc) UpdateAdmin(ctx context.Context, id uint32, req *admindto.UpdateAdminRequest) (*admindto.AdminItem, error) {
	return &admindto.AdminItem{ID: id}, nil
}
func (s adminMgmtSvc) ResetAdminPassword(ctx context.Context, id uint32, req *admindto.ResetAdminPasswordRequest) error {
	return nil
}
func (s adminMgmtSvc) DeleteAdmin(ctx context.Context, id uint32) error { return nil }
func (s adminMgmtSvc) ListGroups(ctx context.Context, req *admindto.UserGroupListRequest) ([]admindto.UserGroupItem, int, error) {
	return nil, 0, nil
}
func (s adminMgmtSvc) CreateGroup(ctx context.Context, req *admindto.CreateUserGroupRequest) (*admindto.UserGroupItem, error) {
	return &admindto.UserGroupItem{}, nil
}
func (s adminMgmtSvc) UpdateGroup(ctx context.Context, id uint32, req *admindto.UpdateUserGroupRequest) (*admindto.UserGroupItem, error) {
	return &admindto.UserGroupItem{ID: id}, nil
}
func (s adminMgmtSvc) DeleteGroup(ctx context.Context, id uint32) error { return nil }
func (s adminMgmtSvc) ListUsers(ctx context.Context, req *admindto.UserListRequest) ([]admindto.UserItem, int, error) {
	return nil, 0, nil
}
func (s adminMgmtSvc) CreateUser(ctx context.Context, req *admindto.CreateUserRequest) (*admindto.UserItem, error) {
	return &admindto.UserItem{}, nil
}
func (s adminMgmtSvc) UpdateUser(ctx context.Context, id uint32, req *admindto.UpdateUserRequest) (*admindto.UserItem, error) {
	return &admindto.UserItem{ID: id}, nil
}
func (s adminMgmtSvc) ResetUserPassword(ctx context.Context, id uint32, req *admindto.ResetUserPasswordRequest) error {
	return nil
}
func (s adminMgmtSvc) DeleteUser(ctx context.Context, id uint32) error { return nil }
func (s adminMgmtSvc) ListUserLoginLogs(ctx context.Context, req *admindto.UserLoginLogListRequest) ([]admindto.UserLoginLogItem, int, error) {
	return nil, 0, nil
}
func (s adminMgmtSvc) ListBanners(ctx context.Context, offset, limit int) ([]admindto.BannerItem, int, error) {
	return nil, 0, nil
}
func (s adminMgmtSvc) CreateBanner(ctx context.Context, req *admindto.CreateBannerRequest) (*admindto.BannerItem, error) {
	return &admindto.BannerItem{}, nil
}
func (s adminMgmtSvc) UpdateBanner(ctx context.Context, id uint32, req *admindto.UpdateBannerRequest) (*admindto.BannerItem, error) {
	return &admindto.BannerItem{ID: id}, nil
}
func (s adminMgmtSvc) DeleteBanner(ctx context.Context, id uint32) error { return nil }

type clientUserSvc struct{}

func (s clientUserSvc) GenerateCaptcha(ctx context.Context, scene string) (*clientdto.CaptchaResponse, error) {
	return &clientdto.CaptchaResponse{}, nil
}

func (s clientUserSvc) Register(ctx context.Context, req *clientdto.RegisterRequest) error {
	return nil
}
func (s clientUserSvc) Login(ctx context.Context, req *clientdto.LoginRequest, ip, ua string) (*clientdto.LoginResponse, error) {
	return &clientdto.LoginResponse{}, nil
}
func (s clientUserSvc) RefreshToken(ctx context.Context, req *clientdto.RefreshTokenRequest) (*clientdto.RefreshTokenResponse, error) {
	return &clientdto.RefreshTokenResponse{}, nil
}
func (s clientUserSvc) Profile(ctx context.Context, userID uint32) (*clientdto.Profile, error) {
	return &clientdto.Profile{ID: userID}, nil
}
func (s clientUserSvc) UpdateProfile(ctx context.Context, userID uint32, req *clientdto.UpdateProfileRequest) (*clientdto.Profile, error) {
	return &clientdto.Profile{ID: userID}, nil
}
func (s clientUserSvc) ChangePassword(ctx context.Context, userID uint32, req *clientdto.ChangePasswordRequest) error {
	return nil
}
func (s clientUserSvc) LoginHistory(ctx context.Context, userID uint32, req *clientdto.LoginHistoryListRequest) ([]clientdto.LoginHistoryItem, int, error) {
	return nil, 0, nil
}
func (s clientUserSvc) ListFavorites(ctx context.Context, userID uint32, req *clientdto.FavoriteListRequest) ([]clientdto.FavoriteItem, int, error) {
	return nil, 0, nil
}
func (s clientUserSvc) AddFavorite(ctx context.Context, userID, videoID uint32) error    { return nil }
func (s clientUserSvc) RemoveFavorite(ctx context.Context, userID, videoID uint32) error { return nil }
func (s clientUserSvc) CheckFavorite(ctx context.Context, userID, videoID uint32) (bool, error) {
	return false, nil
}
func (s clientUserSvc) ListHistory(ctx context.Context, userID uint32, req *clientdto.HistoryListRequest) ([]clientdto.HistoryItem, int, error) {
	return nil, 0, nil
}
func (s clientUserSvc) GetHistory(ctx context.Context, userID, videoID uint32) (*clientdto.HistoryItem, error) {
	return nil, nil
}
func (s clientUserSvc) UpsertHistory(ctx context.Context, userID uint32, req *clientdto.UpsertHistoryRequest) error {
	return nil
}
func (s clientUserSvc) DeleteHistory(ctx context.Context, userID, videoID uint32) error { return nil }
func (s clientUserSvc) ClearHistory(ctx context.Context, userID uint32) error           { return nil }
func (s clientUserSvc) ListComments(ctx context.Context, videoID, userID uint32, req *clientdto.CommentListRequest) ([]clientdto.CommentItem, int, error) {
	return nil, 0, nil
}
func (s clientUserSvc) ListReplies(ctx context.Context, commentID, userID uint32, req *clientdto.CommentListRequest) ([]clientdto.CommentItem, int, error) {
	return nil, 0, nil
}
func (s clientUserSvc) CreateComment(ctx context.Context, userID uint32, req *clientdto.CreateCommentRequest) (*clientdto.CommentItem, error) {
	return &clientdto.CommentItem{}, nil
}
func (s clientUserSvc) VoteComment(ctx context.Context, userID, commentID uint32, req *clientdto.VoteCommentRequest) (*clientdto.VoteCommentResult, error) {
	return &clientdto.VoteCommentResult{}, nil
}
func (s clientUserSvc) RateVideo(ctx context.Context, userID, videoID uint32, req *clientdto.RateVideoRequest) (*clientdto.RatingResult, error) {
	return &clientdto.RatingResult{}, nil
}
func (s clientUserSvc) GetRating(ctx context.Context, userID, videoID uint32) (*clientdto.RatingResult, error) {
	return &clientdto.RatingResult{}, nil
}

type clientBannerSvc struct{}

func (s clientBannerSvc) ListBanners(ctx context.Context) ([]clientdto.BannerItem, error) {
	return nil, nil
}

type adminAdSvc struct{}

func (s adminAdSvc) List(ctx context.Context, offset, limit int) ([]admindto.AdItem, int, error) {
	return nil, 0, nil
}
func (s adminAdSvc) Create(ctx context.Context, req *admindto.CreateAdRequest) (*admindto.AdItem, error) {
	return &admindto.AdItem{}, nil
}
func (s adminAdSvc) Update(ctx context.Context, id uint32, req *admindto.UpdateAdRequest) (*admindto.AdItem, error) {
	return &admindto.AdItem{ID: id}, nil
}
func (s adminAdSvc) Delete(ctx context.Context, id uint32) error { return nil }

type clientAdSvc struct{}

func (s clientAdSvc) List(ctx context.Context, scene string) ([]clientdto.AdItem, error) {
	return nil, nil
}

type adminMediaSvc struct{}

func (s adminMediaSvc) Upload(ctx context.Context, adminID uint32, fh *multipart.FileHeader) (*dto.MediaAsset, error) {
	return &dto.MediaAsset{}, nil
}
func (s adminMediaSvc) List(ctx context.Context, mediaType string, offset, limit int) ([]dto.MediaAsset, int, error) {
	return nil, 0, nil
}
func (s adminMediaSvc) Delete(ctx context.Context, id uint64) error { return nil }
func (s adminMediaSvc) Ping(ctx context.Context) (*admindto.StoragePingResponse, error) {
	return &admindto.StoragePingResponse{OK: true}, nil
}

type clientMediaSvc struct{}

func (s clientMediaSvc) Upload(ctx context.Context, userID uint32, fh *multipart.FileHeader) (*clientdto.UploadMediaResponse, error) {
	return &clientdto.UploadMediaResponse{}, nil
}

type adminUserLiveSvc struct{}

func (s adminUserLiveSvc) ListCategories(ctx context.Context, req *admindto.LiveCategoryListRequest) ([]admindto.LiveCategoryItem, int, error) {
	return nil, 0, nil
}
func (s adminUserLiveSvc) CreateCategory(ctx context.Context, req *admindto.CreateLiveCategoryRequest) (*admindto.LiveCategoryItem, error) {
	return &admindto.LiveCategoryItem{}, nil
}
func (s adminUserLiveSvc) UpdateCategory(ctx context.Context, id uint32, req *admindto.UpdateLiveCategoryRequest) (*admindto.LiveCategoryItem, error) {
	return &admindto.LiveCategoryItem{ID: id}, nil
}
func (s adminUserLiveSvc) DeleteCategory(ctx context.Context, id uint32) error { return nil }
func (s adminUserLiveSvc) ListApplies(ctx context.Context, req *admindto.LiveApplyListRequest) ([]admindto.LiveApplyItem, int, error) {
	return nil, 0, nil
}
func (s adminUserLiveSvc) ApproveApply(ctx context.Context, id, adminID uint32, req *admindto.ReviewLiveApplyRequest) error {
	return nil
}
func (s adminUserLiveSvc) RejectApply(ctx context.Context, id, adminID uint32, req *admindto.ReviewLiveApplyRequest) error {
	return nil
}
func (s adminUserLiveSvc) ListStreamers(ctx context.Context, req *admindto.LiveStreamerListRequest) ([]admindto.LiveStreamerItem, int, error) {
	return nil, 0, nil
}
func (s adminUserLiveSvc) GrantStreamer(ctx context.Context, userID, adminID uint32) error {
	return nil
}
func (s adminUserLiveSvc) RevokeStreamer(ctx context.Context, userID uint32) error { return nil }
func (s adminUserLiveSvc) ListRooms(ctx context.Context, req *admindto.LiveRoomListRequest) ([]admindto.LiveRoomItem, int, error) {
	return nil, 0, nil
}
func (s adminUserLiveSvc) ForceStopRoom(ctx context.Context, roomID uint32) error { return nil }
func (s adminUserLiveSvc) BanRoom(ctx context.Context, roomID uint32) error       { return nil }
func (s adminUserLiveSvc) UnbanRoom(ctx context.Context, roomID uint32) error     { return nil }
func (s adminUserLiveSvc) ListSessions(ctx context.Context, req *admindto.LiveSessionListRequest) ([]admindto.LiveSessionItem, int, error) {
	return nil, 0, nil
}

type clientLiveSvcUser struct{}

func (s clientLiveSvcUser) CreateApply(ctx context.Context, userID uint32, req *clientdto.CreateLiveApplyRequest) (*clientdto.LiveApplyItem, error) {
	return &clientdto.LiveApplyItem{}, nil
}
func (s clientLiveSvcUser) GetMyApply(ctx context.Context, userID uint32) (*clientdto.LiveApplyItem, error) {
	return nil, nil
}
func (s clientLiveSvcUser) ListCategories(ctx context.Context) ([]clientdto.LiveCategoryItem, error) {
	return nil, nil
}
func (s clientLiveSvcUser) ListLivingRooms(ctx context.Context, req *clientdto.LiveRoomListRequest) ([]clientdto.LiveRoomListItem, int, error) {
	return nil, 0, nil
}
func (s clientLiveSvcUser) GetRoom(ctx context.Context, roomID uint32) (*clientdto.LiveRoomDetail, error) {
	return &clientdto.LiveRoomDetail{ID: roomID}, nil
}
func (s clientLiveSvcUser) GetMyRoom(ctx context.Context, userID uint32) (*clientdto.MyLiveRoom, error) {
	return &clientdto.MyLiveRoom{}, nil
}
func (s clientLiveSvcUser) UpdateMyRoom(ctx context.Context, userID uint32, req *clientdto.UpdateMyLiveRoomRequest) (*clientdto.MyLiveRoom, error) {
	return &clientdto.MyLiveRoom{}, nil
}
func (s clientLiveSvcUser) RegenerateKey(ctx context.Context, userID uint32) (*clientdto.MyLiveRoom, error) {
	return &clientdto.MyLiveRoom{}, nil
}
func (s clientLiveSvcUser) Start(ctx context.Context, userID uint32, req *clientdto.StartLiveRequest) (*clientdto.StartLiveResponse, error) {
	return &clientdto.StartLiveResponse{}, nil
}
func (s clientLiveSvcUser) Stop(ctx context.Context, userID uint32) error { return nil }

// NewBusinessHandlers builds no-op business handlers for tests.
func NewBusinessHandlers() BusinessHandlers {
	auth := authSvc{}
	mgmt := adminMgmtSvc{}
	userSvc := clientUserSvc{}
	bannerSvc := clientBannerSvc{}
	liveSvc := clientLiveSvc{}
	return BusinessHandlers{
		AuthService:    auth,
		AdminAuth:      adminhandler.NewAuthHandler(auth),
		AdminCategory:  adminhandler.NewCategoryHandler(adminCategorySvc{}),
		AdminVideo:     adminhandler.NewVideoHandler(adminVideoSvc{}),
		AdminMetadata:  adminhandler.NewMetadataHandler(adminMetadataSvc{}),
		AdminPlay:      adminhandler.NewPlayHandler(adminPlaySvc{}),
		AdminLiveTV:    adminhandler.NewLiveTVHandler(adminLiveSvc{}),
		AdminComment:   adminhandler.NewCommentHandler(adminCommentSvc{}, nil),
		AdminCollect:   adminhandler.NewCollectHandler(adminCollectSvc{}),
		AdminSettings:  adminhandler.NewSettingsHandler(adminSettingsSvc{}, nil),
		AdminLog:       adminhandler.NewLogHandler(adminLogSvc{}),
		AdminMgmt:      adminhandler.NewManagementHandler(mgmt),
		AdminData:      adminhandler.NewDataHandler(adminDataSvc{}),
		AdminAd:        adminhandler.NewAdHandler(adminAdSvc{}),
		AdminMedia:     adminhandler.NewMediaHandler(adminMediaSvc{}),
		AdminLive:      adminhandler.NewLiveHandler(adminUserLiveSvc{}),
		ClientCategory: clienthandler.NewCategoryHandler(clientCategorySvc{}),
		ClientVideo:    clienthandler.NewVideoHandler(clientVideoSvc{}),
		ClientLiveTV:   clienthandler.NewLiveTVHandler(liveSvc, clientLiveProxySvc{}),
		ClientLive:     clienthandler.NewLiveHandler(clientLiveSvcUser{}),
		ClientSettings: clienthandler.NewSettingsHandler(clientSettingsSvc{}),
		ClientUser:     clienthandler.NewUserHandler(userSvc),
		ClientBanner:   clienthandler.NewBannerHandler(bannerSvc),
		ClientAd:       clienthandler.NewAdHandler(clientAdSvc{}),
		ClientMedia:    clienthandler.NewMediaHandler(clientMediaSvc{}),
		LiveTVFeature:  func(c *gin.Context) { c.Next() },
		LiveFeature:    func(c *gin.Context) { c.Next() },
		OpenResource:   openhandler.NewResourceHandler(openResourceSvc{}),
		OpenLive:       openhandler.NewLiveHandler(openLiveHookSvc{}),
		SEO:            seohandler.NewHandler(seosvc.StubService{}, zap.NewNop()),
	}
}

type openLiveHookSvc struct{}

func (openLiveHookSvc) SRSHook(ctx context.Context, hookSecret string, body opensvc.SRSHookBody) error {
	return nil
}

func (openLiveHookSvc) PlayAuth(ctx context.Context, hookSecret, originalURI string) error {
	return nil
}
