-- 2026-11-02 계정·과정 관리: 부모님 확인, 호칭 1회 변경, 일시정지, 그만두기, 이 호 다시 담기
-- Supabase > SQL Editor 에 통째로 붙여넣고 Run (여러 번 돌려도 안전)

alter table vf_storytellers add column if not exists confirmed_at timestamptz;          -- 부모님이 첫 링크에서 "네, 맞아요"를 누른 때
alter table vf_storytellers add column if not exists honorific_changes int not null default 0; -- 호칭 바꾼 횟수 (1번까지)
alter table vf_storytellers add column if not exists paused_until date;                 -- 이 날짜까지 쉬어요 (KST)
alter table vf_storytellers add column if not exists pause_count int not null default 0; -- 일시정지 쓴 횟수 (2번까지)
alter table vf_storytellers add column if not exists stopped_at timestamptz;            -- 그만둔 때
alter table vf_storytellers add column if not exists stop_reason text;                   -- 'user' 그만두기 / 'wrong_number' 부모님이 "제가 아니에요"

alter table vf_prompts add column if not exists redo_count int not null default 0;      -- 이 호 다시 담은 횟수 (1번까지)

-- 이미 이야기를 들려주신 부모님은 확인된 것으로 친다 (기존 가족이 갑자기 멈추지 않게)
update vf_storytellers s set confirmed_at = coalesce(s.confirmed_at, now())
where exists (select 1 from vf_answers a where a.storyteller_id = s.id);
