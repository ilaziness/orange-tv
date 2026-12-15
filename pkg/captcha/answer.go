package captcha

import (
	"encoding/json"
	"math"
)

// 行为验证码用户提交答案（JSON 字符串）。坐标/角度允许小数，服务端 round 兜底。
//
// click:  {"dots":[{"x":12,"y":34},...]}
// slide/drag: {"x":123,"y":56}
// rotate: {"angle":46}

type pointUserAnswer struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
}

type clickUserAnswer struct {
	Dots []pointUserAnswer `json:"dots"`
}

type rotateUserAnswer struct {
	Angle float64 `json:"angle"`
}

// storedClickDot 服务端保存的点选目标。
type storedClickDot struct {
	X      int `json:"x"`
	Y      int `json:"y"`
	Width  int `json:"width"`
	Height int `json:"height"`
}

// storedAnswer 服务端缓存的挑战答案（不返回前端）。
type storedAnswer struct {
	Type  string           `json:"type"`
	Dots  []storedClickDot `json:"dots,omitempty"`
	X     int              `json:"x,omitempty"`
	Y     int              `json:"y,omitempty"`
	Angle int              `json:"angle,omitempty"`
}

func roundCoord(v float64) int {
	return int(math.Round(v))
}

func marshalStored(a *storedAnswer) (string, error) {
	b, err := json.Marshal(a)
	if err != nil {
		return "", err
	}
	return string(b), nil
}

func unmarshalStored(s string) (*storedAnswer, error) {
	var a storedAnswer
	if err := json.Unmarshal([]byte(s), &a); err != nil {
		return nil, err
	}
	return &a, nil
}
