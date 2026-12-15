// Package captcha 提供验证码能力，定义获取与校验的统一接口约定。
//
// 当前提供两类实现，业务侧通过构造函数注入选型，可随时切换：
//   - NewPNG / New：基于 github.com/mojocn/base64Captcha 的图像字符验证码
//   - NewGo：基于 github.com/wenlng/go-captcha/v2 的行为验证码
//     （点选文字/图形、滑动、拖拽、旋转），形式在实现内全局随机并缓存
//
// 设计目标：
//   - 业务侧只依赖 Captcha 接口，屏蔽底层渲染与存储实现
//   - 本包不依赖 internal/*（无 DTO、errcode、HTTP）
//   - 存储可从外部注入；未注入时各实现有进程内降级，保证未配置 Cache 时仍可用
package captcha

import "context"

// 验证码类型常量。Challenge.Type 告知前端如何渲染。
const (
	TypeImage      = "image"
	TypeClickText  = "click_text"
	TypeClickShape = "click_shape"
	TypeSlide      = "slide"
	TypeDrag       = "drag"
	TypeRotate     = "rotate"
)

// Challenge 一次验证码挑战的展示载体。
//
// Type=image 时仅 MasterImage 有意义（字符图 data URI）；
// 行为验证码还需 ThumbImage 与可选的 Thumb* 尺寸/起始位置。
type Challenge struct {
	// ID 验证码唯一标识，前端提交校验时需原样带回。
	ID string
	// Type 验证码类型，见 Type* 常量。
	Type string
	// MasterImage 主图，data URI（如 data:image/jpeg;base64,...）。
	MasterImage string
	// ThumbImage 缩略图/拼图块/待旋转图，data URI；图像字符码可为空。
	ThumbImage string
	// ThumbX / ThumbY 拼图块在主图上的展示起始坐标（非答案目标）。
	ThumbX int
	ThumbY int
	// ThumbWidth / ThumbHeight 拼图块或缩略图尺寸。
	ThumbWidth  int
	ThumbHeight int
	// ExpiresIn 有效期（秒），供前端倒计时刷新。
	ExpiresIn int
}

// Captcha 验证码服务约定：获取验证码 + 校验验证码。
//
// 实现需保证校验后验证码作废（一次性），无论校验成功与否，
// 同一 ID 不可二次校验，防止重放与暴力穷举。
type Captcha interface {
	// Generate 生成并存储一个验证码，返回展示载体与标识。
	// scene 为业务场景（如 login/register），用于隔离不同场景的验证码。
	Generate(ctx context.Context, scene string) (*Challenge, error)

	// Verify 校验验证码答案。
	// 校验后无论成败均作废该验证码（一次性）。
	// 返回的 error 应能被 errors.Is 识别：ErrNotFound / ErrNotMatched。
	Verify(ctx context.Context, id, answer string) error
}
