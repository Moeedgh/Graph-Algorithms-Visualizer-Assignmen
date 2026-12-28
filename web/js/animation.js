/* ==========================================================================
   animation.js — Step-by-Step Animation Engine
   Drives Start, Pause, Resume, Step, Reset, and dynamic Speed changes
   with a single timer guard so duplicate or overlapping timers never occur.
   ========================================================================== */

const AnimationEngine = (function () {
    const SPEEDS = {
        slow: 1100,
        medium: 550,
        fast: 180
    };

    let speedKey = "medium";
    let state = "idle"; // "idle" | "running" | "paused" | "completed"
    let steps = [];
    let result = null;
    let currentIndex = -1;
    let timerId = null;
    let sessionToken = 0;

    let callbacks = {
        onStep: function () {},
        onComplete: function () {},
        onStateChange: function () {}
    };

    function configure(cbs) {
        callbacks.onStep = cbs.onStep || function () {};
        callbacks.onComplete = cbs.onComplete || function () {};
        callbacks.onStateChange = cbs.onStateChange || function () {};
    }

    function clearTimer() {
        if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
        }
    }

    function getDelay() {
        return SPEEDS[speedKey] || SPEEDS.medium;
    }

    function notifyState() {
        callbacks.onStateChange(state, currentIndex, steps.length);
    }

    function finishRun() {
        clearTimer();
        state = "completed";
        callbacks.onComplete(result, steps);
        notifyState();
    }

    function scheduleNext(token) {
        clearTimer();
        timerId = setTimeout(function () {
            if (token !== sessionToken || state !== "running") {
                return;
            }
            timerId = null;
            advanceInternal(true, token);
        }, getDelay());
    }

    function advanceInternal(autoContinue, token) {
        if (steps.length === 0) {
            finishRun();
            return;
        }

        if (currentIndex < steps.length - 1) {
            currentIndex++;
            callbacks.onStep(currentIndex, steps[currentIndex], steps, result);
            notifyState();
            if (autoContinue && state === "running" && token === sessionToken) {
                scheduleNext(token);
            }
        } else {
            finishRun();
        }
    }

    /**
     * Loads algorithm output and immediately starts playing from step 0.
     */
    function start(algoResult, algoSteps) {
        clearTimer();
        sessionToken++;
        const token = sessionToken;

        result = algoResult;
        steps = Array.isArray(algoSteps) ? algoSteps : [];
        currentIndex = -1;

        if (steps.length === 0) {
            finishRun();
            return;
        }

        state = "running";
        advanceInternal(true, token);
    }

    /**
     * Loads algorithm output in paused mode without running any step yet.
     * Used when the user begins stepping directly via the Step button.
     */
    function loadPaused(algoResult, algoSteps) {
        clearTimer();
        sessionToken++;
        result = algoResult;
        steps = Array.isArray(algoSteps) ? algoSteps : [];
        currentIndex = -1;
        state = "paused";
        notifyState();
    }

    /**
     * Pauses automatic playback while preserving the current step and visuals.
     */
    function pause() {
        if (state !== "running") {
            return;
        }
        clearTimer();
        state = "paused";
        notifyState();
    }

    /**
     * Resumes automatic playback from the current step.
     */
    function resume() {
        if (state !== "paused") {
            return;
        }
        clearTimer();
        sessionToken++;
        const token = sessionToken;
        state = "running";
        notifyState();
        advanceInternal(true, token);
    }

    /**
     * Advances exactly one step. If currently running, pauses first then steps once.
     */
    function stepOnce() {
        if (state === "idle" || state === "completed") {
            return;
        }
        if (state === "running") {
            clearTimer();
            state = "paused";
        }
        sessionToken++;
        advanceInternal(false, sessionToken);
    }

    /**
     * Stops timers and clears all run data (does NOT change the graph).
     */
    function reset() {
        clearTimer();
        sessionToken++;
        state = "idle";
        steps = [];
        result = null;
        currentIndex = -1;
        notifyState();
    }

    /**
     * Updates playback speed dynamically. If currently running, reschedules the
     * pending timer cleanly with the new delay without duplicating timers.
     */
    function setSpeed(newSpeed) {
        if (!SPEEDS[newSpeed]) {
            return;
        }
        speedKey = newSpeed;
        if (state === "running") {
            const token = sessionToken;
            scheduleNext(token);
        }
    }

    function getState() {
        return state;
    }

    function getResult() {
        return result;
    }

    function getSpeed() {
        return speedKey;
    }

    return {
        configure: configure,
        start: start,
        loadPaused: loadPaused,
        pause: pause,
        resume: resume,
        stepOnce: stepOnce,
        reset: reset,
        setSpeed: setSpeed,
        getState: getState,
        getResult: getResult,
        getSpeed: getSpeed
    };
})();
