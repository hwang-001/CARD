const encouragement = [
  '괜찮아! 정답을 보고 다음 문제에 도전해 보자.',
  '조금만 더 힘내! 다음 라운드가 있어.',
  '다시 한번 도전해 볼까?',
];

const cheers = [
  '좋아! 다음 단계로 가보자!',
  '기억력이 대단한데?',
  '정확하게 맞혔어!',
];

export function reaction(run) {
  const { phase, level, combo, failures, successes, options, game } = run;
  if (run.paused) return { actor: 'murang', line: '쉬었다가 계속해도 괜찮아.' };
  if (phase === 'fail') return { actor: 'heart', line: encouragement[(failures - 1) % encouragement.length] };
  if (phase === 'success') {
    const actor = ['number', 'objects', 'color'].includes(game.id) ? 'heart' : 'cheer';
    const duo = ['maze', 'grid'].includes(game.id) || [5, 10, 20].includes(combo);
    const line = [5, 10, 20].includes(combo) ? `${combo}콤보! 멋진 기록이야!`
      : options.practice ? '잘했어! 연습을 마쳤어.' : cheers[(successes - 1) % cheers.length];
    return { actor, duo, line };
  }
  if (phase === 'cover') return { actor: 'murang', line: '잠깐, 어떤 부분이 바뀔까?' };
  if (phase === 'memory') return { actor: game.id === 'sound' ? 'music' : 'murang',
    line: game.id === 'sound' ? '귀를 기울여 음의 순서를 기억해 봐.' : level % 2 ? '천천히 잘 기억해 봐!' : '하나씩 자세히 살펴보자.' };
  if (phase === 'input') return { actor: 'murang',
    line: game.id === 'objects' ? '달라진 칸을 모두 고른 뒤 제출해 봐.' : '이제 기억한 답을 입력할 차례야.' };
  if (successes || failures) return { actor: successes && combo ? 'cheer' : 'murang',
    line: combo ? `레벨 ${level}! 다음 문제도 힘내!` : '새 문제를 시작해 볼까?' };
  return { actor: 'murang', line: options.practice ? '연습 결과는 개인 기록에 반영되지 않아.' : '준비됐지? 함께 시작하자!' };
}
