"use client";
import { dash, type User } from "./dashboardApi";
import { Field, useFeedback } from "./shared";
import s from "./dashboard.module.css";
export default function Profile({ user }: { user: User }) {
  const [patch, state] = dash.useProfileMutation(),
    [password, changing] = dash.usePasswordMutation();
  const profile = useFeedback(),
    security = useFeedback();
  return (
    <div className={s.stack}>
      <section className={s.card}>
        <h2>Profile & safety</h2>
        <p>{user.email}</p>
        <form
          className={s.form}
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const val = (key: string) => String(f.get(key) ?? "").trim();
            await profile.act(
              () =>
                patch({
                  name: val("name"),
                  phone: val("phone"),
                  emergencyContact: val("emergencyContact"),
                  ...(user.role === "driver"
                    ? { vehicle: val("vehicle") }
                    : {}),
                }).unwrap(),
              "Profile saved.",
            );
          }}
        >
          <Field name="Full name">
            <input
              name="name"
              required
              defaultValue={user.name}
              maxLength={100}
            />
          </Field>
          <Field name="Phone number">
            <input type="tel" name="phone" defaultValue={user.phone} />
          </Field>
          {user.role === "driver" && (
            <Field name="Vehicle details">
              <input
                name="vehicle"
                defaultValue={user.vehicle}
                maxLength={150}
              />
            </Field>
          )}
          <Field name="Emergency contact number">
            <input
              name="emergencyContact"
              type="tel"
              defaultValue={user.emergencyContact}
            />
          </Field>
          {profile.notice}
          <button disabled={state.isLoading}>Save profile</button>
        </form>
      </section>
      <section className={s.card}>
        <h2>Change password</h2>
        <form
          className={s.form}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            const next = String(f.get("newPassword"));
            const confirm = form.elements.namedItem(
              "confirm",
            ) as HTMLInputElement;
            if (next !== confirm.value) {
              confirm.setCustomValidity("Passwords must match.");
              confirm.reportValidity();
              return;
            }
            const ok = await security.act(
              () =>
                password({
                  currentPassword: String(f.get("currentPassword")),
                  newPassword: next,
                }).unwrap(),
              "Password updated.",
            );
            if (ok) {
              localStorage.setItem("rido.token", ok.value.token);
              window.dispatchEvent(new Event("rido-auth"));
              form.reset();
            }
          }}
          onInput={(e) =>
            (
              e.currentTarget.elements.namedItem("confirm") as HTMLInputElement
            ).setCustomValidity("")
          }
        >
          <Field name="Current password">
            <input
              autoComplete="current-password"
              name="currentPassword"
              type="password"
              required
            />
          </Field>
          <Field name="New password">
            <input
              autoComplete="new-password"
              name="newPassword"
              type="password"
              required
              minLength={8}
            />
          </Field>
          <Field name="Confirm new password">
            <input
              autoComplete="new-password"
              name="confirm"
              type="password"
              required
              minLength={8}
            />
          </Field>
          {security.notice}
          <button disabled={changing.isLoading}>Change password</button>
        </form>
      </section>
    </div>
  );
}
