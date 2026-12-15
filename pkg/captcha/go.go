package captcha

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"sort"
	"time"

	"github.com/golang/freetype/truetype"
	"github.com/wenlng/go-captcha-assets/bindata/chars"
	"github.com/wenlng/go-captcha-assets/resources/fonts/fzshengsksjw"
	"github.com/wenlng/go-captcha-assets/resources/imagesv2"
	"github.com/wenlng/go-captcha-assets/resources/shapes"
	"github.com/wenlng/go-captcha-assets/resources/tiles"
	"github.com/wenlng/go-captcha/v2/base/option"
	"github.com/wenlng/go-captcha/v2/click"
	"github.com/wenlng/go-captcha/v2/rotate"
	"github.com/wenlng/go-captcha/v2/slide"

	pkgcache "github.com/ilaziness/orange-tv/pkg/cache"
)

const (
	// defaultFormTypeTTL 行为验证码形式全局缓存时长。
	defaultFormTypeTTL = 10 * time.Minute
	// defaultValidatePadding 坐标/角度校验容差。
	defaultValidatePadding = 5
	formTypeCacheKey       = "captcha:active_type"
)

// 行为验证码形式池（全局随机，不区分用户）。
var goFormTypes = []string{
	TypeClickText,
	TypeClickShape,
	TypeSlide,
	TypeDrag,
	TypeRotate,
}

// GoOptions 行为验证码配置。
type GoOptions struct {
	Cache       pkgcache.Cache
	ExpireTTL   time.Duration
	FormTypeTTL time.Duration
	Padding     int
}

// GoOption 行为验证码配置函数。
type GoOption func(*GoOptions)

// WithGoCache 注入外部 cache（答案与形式共享）。
func WithGoCache(c pkgcache.Cache) GoOption {
	return func(o *GoOptions) { o.Cache = c }
}

// WithGoExpireTTL 设置单次挑战有效期。
func WithGoExpireTTL(ttl time.Duration) GoOption {
	return func(o *GoOptions) { o.ExpireTTL = ttl }
}

// WithFormTypeTTL 设置全局形式缓存时长。
func WithFormTypeTTL(ttl time.Duration) GoOption {
	return func(o *GoOptions) { o.FormTypeTTL = ttl }
}

// WithValidatePadding 设置校验容差。
func WithValidatePadding(n int) GoOption {
	return func(o *GoOptions) { o.Padding = n }
}

func applyGoOptions(opts []GoOption) *GoOptions {
	o := &GoOptions{
		ExpireTTL:   defaultExpireTTL,
		FormTypeTTL: defaultFormTypeTTL,
		Padding:     defaultValidatePadding,
	}
	for _, opt := range opts {
		opt(o)
	}
	if o.ExpireTTL <= 0 {
		o.ExpireTTL = defaultExpireTTL
	}
	if o.FormTypeTTL <= 0 {
		o.FormTypeTTL = defaultFormTypeTTL
	}
	if o.Padding < 0 {
		o.Padding = defaultValidatePadding
	}
	return o
}

// goCaptcha 基于 wenlng/go-captcha 的行为验证码实现。
type goCaptcha struct {
	store       answerStore
	expireTTL   time.Duration
	formTypeTTL time.Duration
	padding     int

	clickText  click.Captcha
	clickShape click.Captcha
	slideBasic slide.Captcha
	slideDrag  slide.Captcha
	rotate     rotate.Captcha
}

// NewGo 创建行为验证码实现。未注入 Cache 时使用进程内 TTL 存储。
func NewGo(opts ...GoOption) (Captcha, error) {
	o := applyGoOptions(opts)
	var store answerStore
	if o.Cache != nil {
		store = newCacheAnswerStore(o.Cache)
	} else {
		store = newMemoryAnswerStore()
	}

	g := &goCaptcha{
		store:       store,
		expireTTL:   o.ExpireTTL,
		formTypeTTL: o.FormTypeTTL,
		padding:     o.Padding,
	}
	if err := g.initGenerators(); err != nil {
		return nil, err
	}
	return g, nil
}

func (g *goCaptcha) initGenerators() error {
	bgs, err := imagesv2.GetImages()
	if err != nil {
		return fmt.Errorf("captcha: load backgrounds: %w", err)
	}
	font, err := fzshengsksjw.GetFont()
	if err != nil {
		return fmt.Errorf("captcha: load font: %w", err)
	}
	shapeMaps, err := shapes.GetShapes()
	if err != nil {
		return fmt.Errorf("captcha: load shapes: %w", err)
	}
	tileGraphs, err := tiles.GetTiles()
	if err != nil {
		return fmt.Errorf("captcha: load tiles: %w", err)
	}
	slideGraphs := make([]*slide.GraphImage, 0, len(tileGraphs))
	for _, t := range tileGraphs {
		slideGraphs = append(slideGraphs, &slide.GraphImage{
			OverlayImage: t.OverlayImage,
			ShadowImage:  t.ShadowImage,
			MaskImage:    t.MaskImage,
		})
	}

	textBuilder := click.NewBuilder(
		click.WithRangeLen(option.RangeVal{Min: 4, Max: 6}),
		click.WithRangeVerifyLen(option.RangeVal{Min: 2, Max: 4}),
	)
	textBuilder.SetResources(
		click.WithChars(chars.GetChineseChars()),
		click.WithFonts([]*truetype.Font{font}),
		click.WithBackgrounds(bgs),
	)
	g.clickText = textBuilder.Make()

	shapeBuilder := click.NewBuilder(
		click.WithRangeLen(option.RangeVal{Min: 3, Max: 6}),
		click.WithRangeVerifyLen(option.RangeVal{Min: 2, Max: 3}),
	)
	shapeBuilder.SetResources(
		click.WithShapes(shapeMaps),
		click.WithBackgrounds(bgs),
	)
	g.clickShape = shapeBuilder.MakeWithShape()

	slideBuilder := slide.NewBuilder()
	slideBuilder.SetResources(
		slide.WithBackgrounds(bgs),
		slide.WithGraphImages(slideGraphs),
	)
	g.slideBasic = slideBuilder.Make()
	g.slideDrag = slideBuilder.MakeDragDrop()

	rotateBuilder := rotate.NewBuilder()
	rotateBuilder.SetResources(rotate.WithImages(bgs))
	g.rotate = rotateBuilder.Make()
	return nil
}

// Generate 按全局缓存的形式生成挑战；形式缺失时随机并缓存 formTypeTTL。
func (g *goCaptcha) Generate(ctx context.Context, _ string) (*Challenge, error) {
	formType, err := g.resolveFormType(ctx)
	if err != nil {
		return nil, err
	}

	id, err := randomCaptchaID()
	if err != nil {
		return nil, fmt.Errorf("captcha: generate id: %w", err)
	}

	ch, stored, err := g.generateByType(formType)
	if err != nil {
		return nil, err
	}
	ch.ID = id
	ch.Type = formType
	ch.ExpiresIn = int(g.expireTTL.Seconds())

	payload, err := marshalStored(stored)
	if err != nil {
		return nil, fmt.Errorf("captcha: marshal answer: %w", err)
	}
	if err := g.store.Set(ctx, cacheStoreKeyPrefix+id, payload, g.expireTTL); err != nil {
		return nil, err
	}
	return ch, nil
}

func (g *goCaptcha) resolveFormType(ctx context.Context) (string, error) {
	if v, ok := g.store.Get(ctx, formTypeCacheKey); ok && isGoFormType(v) {
		return v, nil
	}
	picked := goFormTypes[secureRandInt(len(goFormTypes))]
	if err := g.store.Set(ctx, formTypeCacheKey, picked, g.formTypeTTL); err != nil {
		return "", err
	}
	return picked, nil
}

func isGoFormType(t string) bool {
	for _, v := range goFormTypes {
		if v == t {
			return true
		}
	}
	return false
}

func (g *goCaptcha) generateByType(formType string) (*Challenge, *storedAnswer, error) {
	switch formType {
	case TypeClickText:
		return g.genClick(g.clickText, TypeClickText)
	case TypeClickShape:
		return g.genClick(g.clickShape, TypeClickShape)
	case TypeSlide:
		return g.genSlide(g.slideBasic, TypeSlide)
	case TypeDrag:
		return g.genSlide(g.slideDrag, TypeDrag)
	case TypeRotate:
		return g.genRotate()
	default:
		return nil, nil, fmt.Errorf("captcha: unknown form type %q", formType)
	}
}

func (g *goCaptcha) genClick(capt click.Captcha, typ string) (*Challenge, *storedAnswer, error) {
	data, err := capt.Generate()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: generate %s: %w", typ, err)
	}
	dots := data.GetData()
	if dots == nil {
		return nil, nil, fmt.Errorf("captcha: generate %s: empty dots", typ)
	}
	keys := make([]int, 0, len(dots))
	for k := range dots {
		keys = append(keys, k)
	}
	sort.Ints(keys)
	storedDots := make([]storedClickDot, 0, len(keys))
	for _, k := range keys {
		d := dots[k]
		storedDots = append(storedDots, storedClickDot{
			X: d.X, Y: d.Y, Width: d.Width, Height: d.Height,
		})
	}
	master, err := data.GetMasterImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: master image: %w", err)
	}
	thumb, err := data.GetThumbImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: thumb image: %w", err)
	}
	return &Challenge{
			MasterImage: master,
			ThumbImage:  thumb,
		}, &storedAnswer{
			Type: typ,
			Dots: storedDots,
		}, nil
}

func (g *goCaptcha) genSlide(capt slide.Captcha, typ string) (*Challenge, *storedAnswer, error) {
	data, err := capt.Generate()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: generate %s: %w", typ, err)
	}
	block := data.GetData()
	if block == nil {
		return nil, nil, fmt.Errorf("captcha: generate %s: empty block", typ)
	}
	master, err := data.GetMasterImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: master image: %w", err)
	}
	tile, err := data.GetTileImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: tile image: %w", err)
	}
	thumbX, thumbY := block.DX, block.DY
	if thumbX == 0 && thumbY == 0 && (block.TileX != 0 || block.TileY != 0) {
		thumbX, thumbY = block.TileX, block.TileY
	}
	return &Challenge{
			MasterImage: master,
			ThumbImage:  tile,
			ThumbX:      thumbX,
			ThumbY:      thumbY,
			ThumbWidth:  block.Width,
			ThumbHeight: block.Height,
		}, &storedAnswer{
			Type: typ,
			X:    block.X,
			Y:    block.Y,
		}, nil
}

func (g *goCaptcha) genRotate() (*Challenge, *storedAnswer, error) {
	data, err := g.rotate.Generate()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: generate rotate: %w", err)
	}
	block := data.GetData()
	if block == nil {
		return nil, nil, fmt.Errorf("captcha: generate rotate: empty block")
	}
	master, err := data.GetMasterImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: master image: %w", err)
	}
	thumb, err := data.GetThumbImage().ToBase64()
	if err != nil {
		return nil, nil, fmt.Errorf("captcha: thumb image: %w", err)
	}
	return &Challenge{
			MasterImage: master,
			ThumbImage:  thumb,
			ThumbWidth:  block.Width,
			ThumbHeight: block.Height,
		}, &storedAnswer{
			Type:  TypeRotate,
			Angle: block.Angle,
		}, nil
}

// Verify 校验行为验证码答案；支持小数坐标 round 后比对。
func (g *goCaptcha) Verify(ctx context.Context, id, answer string) error {
	if id == "" {
		return ErrNotFound
	}
	key := cacheStoreKeyPrefix + id
	raw, ok := g.store.Get(ctx, key)
	if !ok || raw == "" {
		return ErrNotFound
	}
	// 无论成败均作废。
	_ = g.store.Delete(ctx, key)

	stored, err := unmarshalStored(raw)
	if err != nil || stored == nil || stored.Type == "" {
		return ErrNotMatched
	}
	if !g.matchAnswer(stored, answer) {
		return ErrNotMatched
	}
	return nil
}

func (g *goCaptcha) matchAnswer(stored *storedAnswer, answer string) bool {
	switch stored.Type {
	case TypeClickText, TypeClickShape:
		var ua clickUserAnswer
		if err := json.Unmarshal([]byte(answer), &ua); err != nil {
			return false
		}
		if len(ua.Dots) != len(stored.Dots) {
			return false
		}
		for i, d := range stored.Dots {
			sx := roundCoord(ua.Dots[i].X)
			sy := roundCoord(ua.Dots[i].Y)
			if !click.Validate(sx, sy, d.X, d.Y, d.Width, d.Height, g.padding) {
				return false
			}
		}
		return true
	case TypeSlide, TypeDrag:
		var ua pointUserAnswer
		if err := json.Unmarshal([]byte(answer), &ua); err != nil {
			return false
		}
		return slide.Validate(roundCoord(ua.X), roundCoord(ua.Y), stored.X, stored.Y, g.padding)
	case TypeRotate:
		var ua rotateUserAnswer
		if err := json.Unmarshal([]byte(answer), &ua); err != nil {
			return false
		}
		return rotate.Validate(roundCoord(ua.Angle), stored.Angle, g.padding)
	default:
		return false
	}
}

func randomCaptchaID() (string, error) {
	var b [16]byte
	if _, err := rand.Read(b[:]); err != nil {
		return "", err
	}
	return hex.EncodeToString(b[:]), nil
}

func secureRandInt(n int) int {
	if n <= 0 {
		return 0
	}
	var b [1]byte
	if _, err := rand.Read(b[:]); err != nil {
		return 0
	}
	return int(b[0]) % n
}
