/**
 * Google Meet Auto Mute & Camera Off
 * Google Meetの入室前にマイクとカメラを自動的にOFFにする拡張機能
 */
(function () {
  "use strict";

  // === 定数定義 ===
  const CONFIG = {
    TIMEOUT_MS: 10000,
    DEBOUNCE_MS: 200,
    LOG_PREFIX: "[Meet Auto Mute]",
    BUTTON_SELECTOR: 'button[aria-label], div[role="button"][aria-label]',
  };

  const BUTTON_PATTERNS = {
    MIC: ["マイクをオフ", "turn off microphone", "turn off mic"],
    CAMERA: ["カメラをオフ", "turn off camera", "turn off cam"],
  };

  // === 状態管理 ===
  const state = {
    micButtonClicked: false,
    cameraButtonClicked: false,
  };

  // === ユーティリティ関数 ===

  /**
   * ログを出力する
   * @param {string} message - ログメッセージ
   * @param {any} [data] - 追加データ
   */
  const log = (message, data) => {
    const fullMessage = `${CONFIG.LOG_PREFIX} ${message}`;
    data !== undefined
      ? console.log(fullMessage, data)
      : console.log(fullMessage);
  };

  /**
   * すべてのボタンがクリック済みかチェック
   * @returns {boolean}
   */
  const isAllButtonsClicked = () =>
    state.micButtonClicked && state.cameraButtonClicked;

  /**
   * ボタンのaria-labelがパターンに一致するかチェック
   * @param {string} ariaLabel - ボタンのaria-label属性
   * @param {string[]} patterns - マッチングパターンの配列
   * @returns {boolean}
   */
  const matchesPattern = (ariaLabel, patterns) => {
    const lowerLabel = ariaLabel.toLowerCase();
    return patterns.some((pattern) => lowerLabel.includes(pattern));
  };

  /**
   * ボタンをクリックして状態を更新
   * @param {HTMLElement} button - クリックするボタン
   * @param {string} buttonType - ボタンのタイプ（'mic'または'camera'）
   * @param {string} ariaLabel - ボタンのaria-label
   */
  const clickButton = (button, buttonType, ariaLabel) => {
    try {
      button.click();
      state[`${buttonType}ButtonClicked`] = true;
      log(
        `${buttonType === "mic" ? "マイク" : "カメラ"}ボタンをクリック:`,
        ariaLabel,
      );
    } catch (error) {
      log(`${buttonType}ボタンのクリックに失敗:`, error);
    }
  };

  /**
   * ボタンを検出してクリックする
   * @returns {boolean} すべてのボタンがクリック済みの場合true
   */
  const findAndClickButtons = () => {
    if (isAllButtonsClicked()) return true;

    const buttons = document.querySelectorAll(CONFIG.BUTTON_SELECTOR);

    for (const button of buttons) {
      const ariaLabel = button.getAttribute("aria-label");
      if (!ariaLabel) continue;

      // マイクボタンの処理
      if (
        !state.micButtonClicked &&
        matchesPattern(ariaLabel, BUTTON_PATTERNS.MIC)
      ) {
        clickButton(button, "mic", ariaLabel);
        if (isAllButtonsClicked()) return true;
        continue;
      }

      // カメラボタンの処理
      if (
        !state.cameraButtonClicked &&
        matchesPattern(ariaLabel, BUTTON_PATTERNS.CAMERA)
      ) {
        clickButton(button, "camera", ariaLabel);
        if (isAllButtonsClicked()) return true;
      }
    }

    return isAllButtonsClicked();
  };

  /**
   * MutationObserverを停止してログを出力
   * @param {MutationObserver} observer - 停止するobserver
   * @param {string} reason - 停止理由
   */
  const stopObserver = (observer, reason) => {
    observer.disconnect();
    log(`監視を停止: ${reason}`);
  };

  /**
   * 最終結果をログ出力
   */
  const logFinalStatus = () => {
    if (!isAllButtonsClicked()) {
      log("一部のボタンが見つかりませんでした");
      log(`  - マイク: ${state.micButtonClicked ? "クリック済み" : "未検出"}`);
      log(
        `  - カメラ: ${state.cameraButtonClicked ? "クリック済み" : "未検出"}`,
      );
    }
  };

  // === メイン処理 ===

  /**
   * 拡張機能を初期化して実行
   */
  const init = () => {
    log("拡張機能が起動しました");

    // 初回チェック
    if (findAndClickButtons()) {
      log("初回チェックで両方のボタンをクリックしました");
      return;
    }

    // デバウンス用のタイマー
    let debounceTimer = null;

    // MutationObserverでDOM変更を監視（デバウンス付き）
    const observer = new MutationObserver(() => {
      // 前回のタイマーをクリア
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      // 指定時間後に実行
      debounceTimer = setTimeout(() => {
        if (findAndClickButtons()) {
          stopObserver(observer, "両方のボタンをクリックしました");
        }
      }, CONFIG.DEBOUNCE_MS);
    });

    // 監視開始（attributesを削除してパフォーマンス向上）
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // タイムアウト設定
    setTimeout(() => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
      stopObserver(observer, "タイムアウト");
      logFinalStatus();
    }, CONFIG.TIMEOUT_MS);
  };

  // 実行
  init();
})();
