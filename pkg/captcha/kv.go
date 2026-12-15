package captcha

import (
	"context"
	"fmt"
	"sync"
	"time"

	pkgcache "github.com/ilaziness/orange-tv/pkg/cache"
)

// answerStore 行为验证码答案与形式缓存的键值存储。
type answerStore interface {
	Get(ctx context.Context, key string) (string, bool)
	Set(ctx context.Context, key, value string, ttl time.Duration) error
	Delete(ctx context.Context, key string) error
}

// cacheAnswerStore 基于 pkg/cache.Cache 的适配。
type cacheAnswerStore struct {
	cache pkgcache.Cache
}

func newCacheAnswerStore(c pkgcache.Cache) answerStore {
	return &cacheAnswerStore{cache: c}
}

func (s *cacheAnswerStore) Get(ctx context.Context, key string) (string, bool) {
	v, err := s.cache.Get(ctx, key)
	if err != nil || v == nil {
		return "", false
	}
	ans, ok := v.(string)
	if !ok {
		return "", false
	}
	return ans, true
}

func (s *cacheAnswerStore) Set(ctx context.Context, key, value string, ttl time.Duration) error {
	if err := s.cache.Set(ctx, key, value, ttl); err != nil {
		return fmt.Errorf("captcha: answer store set: %w", err)
	}
	return nil
}

func (s *cacheAnswerStore) Delete(ctx context.Context, key string) error {
	if err := s.cache.Delete(ctx, key); err != nil {
		return fmt.Errorf("captcha: answer store delete: %w", err)
	}
	return nil
}

type memEntry struct {
	value     string
	expiresAt time.Time
}

// memoryAnswerStore 进程内 TTL 存储，cache 未注入时降级使用。
type memoryAnswerStore struct {
	mu   sync.Mutex
	data map[string]memEntry
}

func newMemoryAnswerStore() answerStore {
	return &memoryAnswerStore{data: make(map[string]memEntry)}
}

func (s *memoryAnswerStore) Get(_ context.Context, key string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := s.data[key]
	if !ok {
		return "", false
	}
	if !e.expiresAt.IsZero() && time.Now().After(e.expiresAt) {
		delete(s.data, key)
		return "", false
	}
	return e.value, true
}

func (s *memoryAnswerStore) Set(_ context.Context, key, value string, ttl time.Duration) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	var exp time.Time
	if ttl > 0 {
		exp = time.Now().Add(ttl)
	}
	s.data[key] = memEntry{value: value, expiresAt: exp}
	return nil
}

func (s *memoryAnswerStore) Delete(_ context.Context, key string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.data, key)
	return nil
}
