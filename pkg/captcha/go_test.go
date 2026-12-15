package captcha

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"testing"
	"time"
)

func TestNewGoGenerate(t *testing.T) {
	c, err := NewGo()
	if err != nil {
		t.Fatalf("NewGo: %v", err)
	}
	ch, err := c.Generate(context.Background(), "login")
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}
	if ch.ID == "" {
		t.Fatal("empty id")
	}
	if !isGoFormType(ch.Type) {
		t.Fatalf("unexpected type %q", ch.Type)
	}
	if ch.MasterImage == "" {
		t.Fatal("empty master image")
	}
	if ch.ThumbImage == "" {
		t.Fatal("empty thumb image")
	}
	if ch.ExpiresIn <= 0 {
		t.Fatalf("bad expires_in %d", ch.ExpiresIn)
	}
}

func TestGoFormTypeCached(t *testing.T) {
	c, err := NewGo(WithFormTypeTTL(time.Minute))
	if err != nil {
		t.Fatalf("NewGo: %v", err)
	}
	gc := c.(*goCaptcha)
	ch1, err := c.Generate(context.Background(), "login")
	if err != nil {
		t.Fatalf("Generate1: %v", err)
	}
	// 连续生成应沿用同一形式。
	for i := 0; i < 3; i++ {
		ch, err := c.Generate(context.Background(), "login")
		if err != nil {
			t.Fatalf("Generate%d: %v", i+2, err)
		}
		if ch.Type != ch1.Type {
			t.Fatalf("form type changed: first=%s later=%s", ch1.Type, ch.Type)
		}
	}
	cached, ok := gc.store.Get(context.Background(), formTypeCacheKey)
	if !ok || cached != ch1.Type {
		t.Fatalf("form type cache want %s got %q ok=%v", ch1.Type, cached, ok)
	}
}

func TestGoVerifySlideFloatCoords(t *testing.T) {
	c, err := NewGo()
	if err != nil {
		t.Fatalf("NewGo: %v", err)
	}
	gc := c.(*goCaptcha)
	// 强制 slide，避免随机到点选增加复杂度。
	_ = gc.store.Set(context.Background(), formTypeCacheKey, TypeSlide, time.Minute)

	ch, err := c.Generate(context.Background(), "login")
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}
	if ch.Type != TypeSlide {
		t.Fatalf("want slide, got %s", ch.Type)
	}
	raw, ok := gc.store.Get(context.Background(), cacheStoreKeyPrefix+ch.ID)
	if !ok {
		t.Fatal("missing stored answer")
	}
	stored, err := unmarshalStored(raw)
	if err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	// 故意用带小数的坐标，服务端应 round。
	answer := fmt.Sprintf(`{"x":%.4f,"y":%.4f}`, float64(stored.X)+0.4, float64(stored.Y)-0.4)
	if err := c.Verify(context.Background(), ch.ID, answer); err != nil {
		t.Fatalf("Verify float coords: %v", err)
	}
	if err := c.Verify(context.Background(), ch.ID, answer); !errors.Is(err, ErrNotFound) {
		t.Fatalf("one-time: want ErrNotFound, got %v", err)
	}
}

func TestGoVerifyNotMatched(t *testing.T) {
	c, err := NewGo()
	if err != nil {
		t.Fatalf("NewGo: %v", err)
	}
	gc := c.(*goCaptcha)
	_ = gc.store.Set(context.Background(), formTypeCacheKey, TypeSlide, time.Minute)
	ch, err := c.Generate(context.Background(), "login")
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}
	if err := c.Verify(context.Background(), ch.ID, `{"x":0,"y":0}`); !errors.Is(err, ErrNotMatched) {
		t.Fatalf("want ErrNotMatched, got %v", err)
	}
}

func TestGoVerifyRotateFloatAngle(t *testing.T) {
	c, err := NewGo()
	if err != nil {
		t.Fatalf("NewGo: %v", err)
	}
	gc := c.(*goCaptcha)
	_ = gc.store.Set(context.Background(), formTypeCacheKey, TypeRotate, time.Minute)
	ch, err := c.Generate(context.Background(), "login")
	if err != nil {
		t.Fatalf("Generate: %v", err)
	}
	raw, ok := gc.store.Get(context.Background(), cacheStoreKeyPrefix+ch.ID)
	if !ok {
		t.Fatal("missing stored answer")
	}
	stored, err := unmarshalStored(raw)
	if err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	// 用户角度：校验公式为 angle + dAngle 落在 [360-padding, 360+padding]
	// 即用户提交接近 360-stored.Angle。
	userAngle := float64(360-stored.Angle) + 0.6
	payload, _ := json.Marshal(rotateUserAnswer{Angle: userAngle})
	if err := c.Verify(context.Background(), ch.ID, string(payload)); err != nil {
		t.Fatalf("Verify rotate: %v (stored angle=%d user=%.2f)", err, stored.Angle, userAngle)
	}
}

func TestRoundCoord(t *testing.T) {
	if roundCoord(1.4) != 1 || roundCoord(1.5) != 2 || roundCoord(-1.6) != -2 {
		t.Fatal("roundCoord unexpected")
	}
}
