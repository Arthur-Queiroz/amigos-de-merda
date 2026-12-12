import { test, expect } from '@playwright/test';

test.describe('Amigos de Merda — E2E', () => {
  test('3-player voting round: create public room, search, direct link, vote secretly, reveal voters & score', async ({
    browser,
  }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();

    const p1 = await ctx1.newPage();
    const p2 = await ctx2.newPage();
    const p3 = await ctx3.newPage();

    try {
      await p1.goto('/');
      await p1.getByTestId('nickname-input').fill('ArthurHost');
      await p1.getByTestId('room-name-input').fill('Mesa Amigos E2E');
      await p1.getByTestId('create-room-submit').click();

      await expect(p1).toHaveURL(/\/sala\/[A-Z0-9]{6}$/);
      const roomCode = p1.url().split('/').pop()!;

      await p2.goto('/');
      await p2.getByTestId('nickname-input').fill('BiaVote');
      await p2.getByTestId('search-rooms-input').fill('Mesa Amigos E2E');
      await expect(p2.getByTestId(`join-room-${roomCode}`)).toBeVisible({ timeout: 10_000 });
      await p2.getByTestId(`join-room-${roomCode}`).click();

      await p3.goto(`/sala/${roomCode}`);
      await p3.getByTestId('direct-join-nickname').fill('CarlosVote');
      await p3.getByTestId('direct-join-submit').click();

      await expect(p1.getByTestId('lobby-players')).toContainText('CarlosVote');

      await p1.getByTestId('deck-option-caos-e-role').click();
      await p1.getByTestId('start-game-btn').click();

      await expect(p1.getByTestId('question-card')).toBeVisible();
      await expect(p2.getByTestId('question-card')).toBeVisible();
      await expect(p3.getByTestId('question-card')).toBeVisible();

      // All 3 players vote for CarlosVote (2 votes) and BiaVote (1 vote)
      await p1.getByTestId('vote-target-CarlosVote').click();
      await p2.getByTestId('vote-target-CarlosVote').click();
      await p3.getByTestId('vote-target-BiaVote').click();

      // Reveal screen shows CarlosVote as winner and shows who voted for whom
      await expect(p1.getByTestId('round-result')).toBeVisible();
      await expect(p1.getByTestId('round-result')).toContainText('CarlosVote levou a carta');
      await expect(p1.getByTestId('round-result')).toContainText('ArthurHost');
      await expect(p1.getByTestId('round-result')).toContainText('BiaVote');
    } finally {
      await ctx1.close().catch(() => {});
      await ctx2.close().catch(() => {});
      await ctx3.close().catch(() => {});
    }
  });

  test('private room with password rejects wrong password and accepts right password', async ({
    browser,
  }) => {
    const ctxHost = await browser.newContext();
    const ctxGuest = await browser.newContext();
    const host = await ctxHost.newPage();
    const guest = await ctxGuest.newPage();

    try {
      await host.goto('/');
      await host.getByTestId('nickname-input').fill('HostSec');
      await host.getByTestId('room-name-input').fill('Sala Privada');
      await host.getByTestId('room-private-btn').click();
      await host.getByTestId('room-password-input').fill('segredo123');
      await host.getByTestId('create-room-submit').click();

      await expect(host).toHaveURL(/\/sala\/[A-Z0-9]{6}$/);
      const roomCode = host.url().split('/').pop()!;

      await guest.goto(`/sala/${roomCode}`);
      await guest.getByTestId('direct-join-nickname').fill('Convidado');
      await guest.getByTestId('direct-join-password').fill('errada');
      await guest.getByTestId('direct-join-submit').click();
      await expect(guest.getByText(/Senha incorreta/)).toBeVisible();

      await guest.getByTestId('direct-join-password').fill('segredo123');
      await guest.getByTestId('direct-join-submit').click();
      await expect(guest.getByTestId('lobby-players')).toContainText('Convidado');
    } finally {
      await ctxHost.close().catch(() => {});
      await ctxGuest.close().catch(() => {});
    }
  });

  test('admin can login, create custom deck, add & delete questions, and see deck in lobby', async ({
    page,
  }) => {
    const uniqueDeckName = `Baralho Turma ${Date.now().toString().slice(-4)}`;

    await page.goto('/admin');
    await page.getByTestId('admin-username').fill('admin');
    await page.getByTestId('admin-password').fill('e2e-password');
    await page.getByTestId('admin-login-submit').click();

    await expect(page.getByText('Gerenciador de Baralhos')).toBeVisible();

    await page.getByTestId('new-deck-btn').click();
    await page.getByTestId('new-deck-name').fill(uniqueDeckName);
    await page.getByTestId('new-deck-desc').fill('Perguntas customizadas E2E');
    await page.getByTestId('new-deck-submit').click();

    await expect(page.getByRole('heading', { name: uniqueDeckName })).toBeVisible();

    await page.getByTestId('new-question-text').fill('Quem aqui passou no teste E2E?');
    await page.getByTestId('add-question-submit').click();
    await expect(page.getByText('Quem aqui passou no teste E2E?')).toBeVisible();

    await page.getByTestId('new-question-text').fill('Pergunta temporaria para apagar');
    await page.getByTestId('add-question-submit').click();
    await expect(page.getByText('Pergunta temporaria para apagar')).toBeVisible();
    await page
      .locator('div', { hasText: /^Pergunta temporaria para apagar$/ })
      .getByTitle('Remover pergunta')
      .click();
    await expect(page.getByText('Pergunta temporaria para apagar')).toHaveCount(0);

    await page.goto('/');
    await page.getByTestId('nickname-input').fill('TesterAdmin');
    await page.getByTestId('create-room-submit').click();
    await expect(page.getByTestId('deck-selector')).toContainText(uniqueDeckName);
  });

  test('PWA manifest, icons, and service worker register cleanly', async ({ page, request }) => {
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      name: string;
      display: string;
      icons: Array<{ src: string }>;
    };
    expect(manifest.name).toBe('Amigos de Merda');
    expect(manifest.display).toBe('standalone');
    for (const icon of manifest.icons) {
      expect((await request.get(icon.src)).status()).toBe(200);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const swRegistered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      return Boolean(reg.active);
    });
    expect(swRegistered).toBe(true);
  });
});
