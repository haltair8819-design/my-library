/* 사용법 (설정 → 도움말 · 정보 → 사용법) — 모임원용 사용법 카드 13장과 같은 내용을 앱 글자로.
 * 화면 그림은 src/assets/manual/*.webp (예시 데이터로 찍은 것), 크기는 sizes.json */
import type { ReactNode } from 'react'
import { go } from '../lib/nav'
import sizes from '../assets/manual/sizes.json'

const IMGS = import.meta.glob<string>('../assets/manual/*.webp', { eager: true, query: '?url', import: 'default' })
type ShotId = keyof typeof sizes
function Shot({ id, alt, wide }: { id: ShotId; alt: string; wide?: boolean }) {
  const [w, h] = sizes[id]
  return <img className={'man-shot' + (wide ? ' wide' : '')} src={IMGS[`../assets/manual/${id}.webp`]} width={w} height={h} alt={alt + ' (예시 화면)'} />
}
/** 그림 속 빨간 번호와 짝이 맞는 설명 */
function Steps({ from = 1, items }: { from?: number; items: [string, ReactNode][] }) {
  return <ol className="man-steps" start={from}>{items.map(([t, d], i) => <li key={t}><i aria-hidden="true">{from + i}</i><div><b>{t}</b><span>{d}</span></div></li>)}</ol>
}
const Tip = ({ children }: { children: ReactNode }) => <div className="notice man-tip">{children}</div>
const Box = ({ t, children }: { t: string; children: ReactNode }) => <div className="panel2 man-box"><h4>{t}</h4>{children}</div>
const Qa = ({ q, children }: { q: string; children: ReactNode }) => <div className="panel2 man-box"><h4>{q}</h4><p>{children}</p></div>

const TOPICS: { t: string; sub: string; body: () => ReactNode }[] = [
  { t: '열고 설치하기', sub: '스토어에서 받지 않고, 앱 주소를 홈 화면에 추가해요', body: () => <>
    <Tip><b>당근 채팅방에서는 링크를 복사해서 열어 주세요.</b> 당근 앱 안에서 열린 화면에서는 구글 로그인이 막힐 수 있어요. 링크를 꾹 눌러 복사한 뒤 아이폰은 Safari, 안드로이드는 크롬 주소창에 붙여 넣어요.</Tip>
    <Box t="아이폰 (Safari)"><ol className="set-guide"><li><b>⋯</b> 누르기 (⋯가 없으면 바로 공유 버튼)</li><li><b>공유</b></li><li><b>홈 화면에 추가</b> (안 보이면 목록을 아래로 내려요)</li><li><b>‘웹 앱으로 열기’</b>를 켜고 추가</li></ol></Box>
    <Box t="안드로이드 (크롬)"><ol className="set-guide"><li>오른쪽 위 <b>⋮</b> 누르기</li><li><b>홈 화면에 추가</b> (‘앱 설치’라고 나오기도 해요)</li><li><b>설치</b></li></ol><p>메뉴가 다르게 보이면 크롬에서 연 게 맞는지 확인해요.</p></Box>
    <Tip>홈 화면에 ‘나의 서재’ 아이콘이 생기면 끝이에요. <b>이제부터는 이 아이콘으로 열어 주세요.</b></Tip></> },
  { t: '로그인과 첫 화면', sub: '구글 계정으로 바로 시작해요. 따로 가입하지 않아요', body: () => <>
    <Shot id="login" alt="로그인 버튼" />
    <Steps items={[['Google로 시작하기', '홈 화면 아이콘으로 열고 눌러요']]} />
    <Shot id="first" alt="첫 안내" />
    <Steps from={2} items={[['첫 안내 3장', '처음 한 번 나와요. 설정 → 도움말 · 정보 → 처음 쓰는 법에서 다시 봐요']]} />
    <Shot id="home" alt="서재 첫 화면" />
    <Steps from={3} items={[['내 독서 숫자', '필사, 인생 문장은 누르면 모아 봐요'], ['다시 만나는 문장', '예전에 적은 문장이 하나씩 나와요'], ['책 상태', '읽는 중 · 읽고 싶은 · 완독'], ['+ 버튼', '책을 담을 때 눌러요. 처음에는 서재가 비어 있어요'], ['아래 메뉴', '독후감 같은 긴 글은 ‘기록’에 써요']]} />
    <Tip>상태 단추 아래에서 <b>목록 ⇄ 책장</b> 스위치를 좌우로 밀어 바꿔요. 책장에서는 쪽수가 많을수록 책이 두꺼워요. 설정 → 화면에서 <b>다 읽은 책 달마다 쌓기</b>를 켤 수 있어요.</Tip></> },
  { t: '책 담기', sub: '서재에서 +를 누르고 제목으로 찾아요', body: () => <>
    <Shot id="add" alt="책 검색" />
    <Steps items={[['제목을 넣고 검색', '저자나 ISBN으로도 찾아요'], ['내 책 고르기', '표지, 저자, 출판사, 쪽수가 채워져요']]} />
    <Shot id="add3" alt="책 정보 입력" />
    <Steps from={3} items={[['상태 고르기', '읽는중 · 완독 · 중단 · 읽을예정'], ['도서관 책이면 반납일', '3일 전부터 서재 위에 알려 줘요'], ['맨 아래 저장', '쪽수가 비어 있으면 직접 넣어요']]} />
    <Tip>📷 <b>바코드</b>는 안드로이드 크롬에서 쓸 수 있어요. 아이폰에서는 제목이나 바코드 아래 숫자(ISBN)로 찾아 주세요.</Tip></> },
  { t: '필사 쓰기', sub: '책을 열고 +를 누르면 쓰는 화면이 나와요', body: () => <>
    <Shot id="write" alt="필사 쓰는 화면" />
    <Steps items={[['종류', '필사 · 내 생각 · 메모'], ['문장 적기', '제목은 위 칸에 붙여요'], ['눌러서 펼치기', '쪽수 · 키워드 · 인생 문장'], ['완료', '쓰는 동안에도 저장돼요']]} />
    <Shot id="write2" alt="쪽수와 키워드를 펼친 화면" />
    <Steps from={5} items={[['쪽수', '전자책은 45%처럼 적어도 돼요'], ['키워드', '쉼표로 나눠요. 예: 성장, 자유'], ['인생 문장', '★ 하나부터 셋까지']]} />
    <Tip>책에서 복사한 글을 붙여 넣으면 줄바꿈이 정리돼요. 한 문장을 쓰고 이어서 쓰려면 <b>⋯ → 저장하고 다음 문장</b>을 눌러요.</Tip></> },
  { t: '필사와 생각 모아 보기', sub: '책을 열고 아래로 내리면 그 책의 문장이 모여 있어요', body: () => <>
    <Shot id="snips" alt="책 안의 필사 목록" />
    <Steps items={[['필사 / 내 생각 · 메모', '책 문장과 내 글을 나눠 봐요'], ['+ 문장', '여기서도 새로 써요'], ['문장 누르기', '고치거나, ⋯ 메뉴에서 지워요'], ['문장에 단 메모', '쓰는 화면의 ‘+ 메모 달기’로 붙여요']]} />
    <Tip>💡 문장을 <b>꾹 누르면</b> 여러 개를 골라 한꺼번에 바꾸거나, ≡를 끌어 순서를 바꿀 수 있어요.</Tip>
    <Tip>📖 모임 전에 이야기하고 싶은 문장에 <b>#발제</b> 같은 키워드를 달아 두면, 모임 날 검색으로 바로 꺼낼 수 있어요.</Tip></> },
  { t: '읽은 쪽수 남기기', sub: '몇 쪽까지 읽었는지만 적으면 나머지는 계산해 줘요', body: () => <>
    <Shot id="book" alt="책 화면의 읽은 쪽수 칸" />
    <Steps items={[['지금 몇 쪽?', '읽은 곳까지 쪽수를 적어요'], ['여기까지 읽었어요', '오늘 읽은 양이 기록돼요'], ['진행률', '이 속도면 언제 다 읽을지도 나와요'], ['오늘 완독했어요', '다 읽은 날 눌러요']]} />
    <Shot id="rate" alt="완독한 뒤 별점 창" />
    <Steps from={5} items={[['별점', '완독하면 창이 떠요'], ['한줄평', '나중에 책 화면에서 고칠 수 있어요']]} />
    <Tip>기록을 빼먹은 날은 책 화면의 <b>+ 지난 날짜 기록 추가</b>로 채워요.</Tip></> },
  { t: '문장 다시 찾기', sub: '“그 문장 어디 있었지?” 할 때 써요', body: () => <>
    <Shot id="search" alt="서재 검색 결과" />
    <Steps items={[['서재 검색칸에 낱말 넣기', '책 · 저자 · 문장을 한꺼번에 찾아요. #고독처럼 쓰면 그 키워드만 찾아요'], ['결과를 누르면 그 문장으로', '책 이름과 쪽수도 같이 보여요']]} />
    <Shot id="life" alt="인생 문장 화면" />
    <Steps from={3} items={[['★ 개수로 골라 보기', '서재 맨 위 ‘인생 문장’을 누르면 열려요']]} /></> },
  { t: '연결망과 통계', sub: '기록이 쌓일수록 볼 것이 많아져요', body: () => <>
    <Shot id="graph" alt="독서 연결망" />
    <Steps items={[['점 누르기', '가까운 키워드 6개와 문장이 모여요. 필사에 키워드를 달아야 채워져요']]} />
    <Tip>설정 → 화면에서 디자인을 <b>숲</b>으로 바꾸면 연결망이 <b>생각나무</b>로, <b>은하수</b>로 바꾸면 <b>밤하늘</b>로 바뀌어요. 쓰는 방법은 같아요.</Tip>
    <Shot id="stats" alt="독서 통계" />
    <Steps from={2} items={[['더보기 → 독서 통계', '완독한 책, 매일 읽은 쪽수, 올해 목표를 봐요']]} />
    <Tip>올해 목표 권수는 <b>설정 → 독서 → 독서 목표</b>에서 정해요.</Tip></> },
  { t: '구글 드라이브 백업 켜기', sub: '한 번만 연결하면 그다음부터는 저절로 저장돼요', body: () => <>
    <Shot id="driveRow" alt="기록 관리 화면" />
    <Steps items={[['설정 → 기록 관리', '‘구글 드라이브 자동 백업’을 눌러요']]} />
    <Shot id="driveGo" alt="드라이브 연결 창" />
    <Steps from={2} items={[['구글 드라이브 연결하기', '구글 창이 뜨면 허용해요. 첫 백업까지 바로 돼요']]} />
    <Shot id="driveFreq" alt="매일 · 매주 고르기" />
    <Steps from={3} items={[['매일 / 매주 고르기', '처음에는 ‘매주’로 되어 있어요']]} />
    <Shot id="driveHome" alt="서재에 뜬 백업 안내" />
    <Steps from={4} items={[['서재에서도 켤 수 있어요', '책을 3권 이상 담으면 이 카드가 떠요. ‘알아보기’를 눌러요']]} />
    <Tip>🔒 앱이 만든 백업 파일만 다루고, 드라이브의 다른 파일은 보지 않아요.</Tip></> },
  { t: '백업은 이렇게 저장돼요', sub: '앱을 열지 않아도 서버가 때맞춰 저장해요', body: () => <>
    <Steps items={[['나의 서재', '책 · 필사 · 독서 기록 · 노트 · 메모를 모아'], ['매주 자동으로', '매일로 바꿀 수 있어요'], ['내 구글 드라이브에', '‘나의 서재 백업’ 폴더에 저장해요']]} />
    <Box t="📁 내 드라이브 › 나의 서재 백업">
      <p><b>나의서재-백업-2026-12-27</b><br />구글 시트. 눌러서 바로 읽을 수 있어요. 책 · 필사 · 독서기록 · 노트 · 메모가 탭으로 나뉘어 있어요.</p>
      <table className="man-table"><thead><tr><th>제목</th><th>저자</th><th>상태</th><th>별점</th></tr></thead><tbody><tr><td>어린 왕자</td><td>앙투안 드 생텍쥐페리</td><td>완독</td><td>5</td></tr><tr><td>데미안</td><td>헤르만 헤세</td><td>읽는중</td><td /></tr></tbody></table>
      <p><b>나의서재-백업-2026-12-27.json</b><br />기록 전체를 그대로 담은 보관용 파일이에요.</p></Box>
    <p className="small">드라이브 모습을 보여 주는 예시예요. 최근 15번까지 남고, 오래된 것부터 지워져요.</p>
    <h3>잘 되고 있는지 보기</h3>
    <Shot id="driveCheck" alt="백업 상태" />
    <Steps items={[['마지막 백업', '날짜가 최근이면 잘 된 거예요'], ['다음 백업', '다음에 저장될 날이에요'], ['저장 위치', '누르면 드라이브 폴더가 열려요']]} />
    <Tip>백업이 실패하면 서재 위에 <b>⚠ 알림 카드</b>가 떠요. 바로 저장하고 싶을 때는 같은 화면의 <b>지금 백업하기</b>를 눌러요.</Tip></> },
  { t: '폰 알림 켜기', sub: '도서관 책 반납일을 전날 저녁과 당일 아침에 알려 줘요', body: () => <>
    <Tip><b>앱과 폰, 두 군데에서 켜야 알림이 와요.</b> 스토어 앱이 아니라 크롬 · 사파리로 만든 홈 화면 앱이라서, 폰 설정에서도 알림을 허용해야 해요.</Tip>
    <Shot id="notify" alt="알림 설정" />
    <Steps items={[['앱에서 켜기', <>홈 화면 아이콘으로 열고 설정 → 알림 → ‘이 기기에서 알림 받기’를 켜요. 폰이 물어보면 허용을 눌러요</>], ['폰 설정 확인하기', '아래처럼 알림이 허용돼 있는지 봐요'], ['테스트 알림 보내기', '몇 초 안에 오면 끝이에요']]} />
    <PhoneNotify /></> },
  { t: '컴퓨터로 쓰기', sub: '같은 주소를 컴퓨터에서 열면 넓은 화면으로 보여요', body: () => <>
    <Shot id="pc" alt="컴퓨터에서 본 서재" wide />
    <p>같은 구글 계정으로 로그인하면 폰에서 쓴 기록이 그대로 보여요.</p>
    <Shot id="pc2" alt="컴퓨터에서 필사 쓰기" wide />
    <p>오른쪽 칸에 바로 쓰고, <b>Ctrl + Enter</b>로 저장한 뒤 다음 문장을 이어 써요.</p></> },
  { t: '궁금한 점', sub: '막히면 여기부터 봐 주세요', body: () => <>
    <Qa q="다른 모임원이 제 기록을 볼 수 있나요?">아니요. 다른 모임원에게는 보이지 않아요. 다만 앱 운영자는 서버를 관리하는 권한이 있어 기술적으로는 볼 수 있어요.</Qa>
    <Qa q="로그인할 때 403 오류가 나와요.">당근이나 카카오톡 같은 앱 안에서 열면 나올 수 있어요. 링크를 복사해 Safari나 크롬에서 열어 주세요.</Qa>
    <Qa q="인터넷이 없어도 쓸 수 있나요?">한 번 열어 둔 뒤라면 필사와 쪽수 기록은 돼요. 연결되면 자동으로 올라가요. 책 검색은 인터넷이 필요해요.</Qa>
    <Qa q="폰을 바꾸면요?">같은 구글 계정으로 로그인하면 그대로 이어져요.</Qa>
    <Qa q="도서관 반납일을 폰 알림으로 받고 싶어요.">사용법 11번 ‘폰 알림 켜기’처럼 앱과 폰 설정에서 알림을 켜 주세요. 반납 전날 저녁 8시와 당일 아침 8시에 와요.</Qa>
    <Qa q="기록을 읽기 쉬운 파일로 받고 싶어요.">설정 → 기록 관리 → 전체 내보내기</Qa>
    <Qa q="구글 드라이브를 연결하지 않으면 백업이 안 되나요?">서버에도 매주 일요일 새벽에 따로 저장돼요. 설정 → 기록 관리 → 서버 자동 백업에서 최근 8주 것을 내려받을 수 있어요.</Qa>
    <Qa q="그만 쓰고 싶어요.">설정 → 계정 · 보안 → 탈퇴. 앱의 기록이 모두 지워지고 되돌릴 수 없어요. 내 드라이브에 저장한 파일은 남아요.</Qa></> },
]

/** 폰 설정에서 알림 허용하는 법 (사용법 11번 · 설정 → 알림 → 알림이 안 올 때) */
export function PhoneNotify() {
  return <>
    <Box t="안드로이드 폰 설정"><ol className="set-guide"><li>설정 → 애플리케이션 → <b>나의 서재</b> → 알림 허용</li><li>설정 → 애플리케이션 → <b>Chrome</b> → 알림 허용</li></ol></Box>
    <Box t="아이폰 설정"><ol className="set-guide"><li>설정 → 알림 → <b>나의 서재</b> → 알림 허용</li></ol><p>홈 화면에 추가한 앱에서만 와요. iOS 16.4 이상이어야 해요.</p></Box></>
}

/* 설정 안쪽 화면 이름: 'manual' = 목록, 'manual-4' = 4번 주제 */
export const isManual = (k?: string) => /^manual(-\d+)?$/.test(k || '')
const topicNo = (k?: string) => { const n = Number((k || '').split('-')[1]); return TOPICS[n - 1] ? n : 0 }
export function manualTitle(k?: string) { const n = topicNo(k); return n ? TOPICS[n - 1].t : '사용법' }
export function ManualBody({ k }: { k?: string }) {
  const n = topicNo(k)
  if (!n) return <>
    <p className="small man-lead">궁금한 것을 누르면 화면 그림과 함께 볼 수 있어요. 그림 속 책과 기록은 모두 예시예요.</p>
    <div className="set-card">{TOPICS.map((x, i) => <button type="button" key={x.t} className="set-row" onClick={() => go('settings', 'manual-' + (i + 1))}>
      <span className="set-ic man-no">{i + 1}</span><span className="set-tx"><b>{x.t}</b><span>{x.sub}</span></span></button>)}</div></>
  const x = TOPICS[n - 1]
  return <div className="man">
    <p className="man-lead">{x.sub}</p>
    {x.body()}
    <div className="actions">
      {n > 1 && <button className="btn grow" onClick={() => go('settings', 'manual-' + (n - 1))}>← {TOPICS[n - 2].t}</button>}
      {n < TOPICS.length && <button className="btn primary grow" onClick={() => go('settings', 'manual-' + (n + 1))}>{TOPICS[n].t} →</button>}
    </div></div>
}
