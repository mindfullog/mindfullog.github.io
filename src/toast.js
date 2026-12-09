const LIFETIME = 6000;

// The one toast of the app. Anything raises it with `$dispatch('toast', { message, actions: [{ label, run }] })` and
// lowers it with `$dispatch('toast-dismiss')`; a new toast replaces the one on screen. It goes away on its own, on Esc,
// and when an action is taken.
export function toastHost() {
    let timer = null;

    return {
        current: null,

        show(detail) {
            clearTimeout(timer);
            this.current = detail;
            timer = setTimeout(() => this.dismiss(), LIFETIME);
        },

        dismiss() {
            clearTimeout(timer);
            this.current = null;
        },

        choose(action) {
            this.dismiss();
            action.run();
        },
    };
}
