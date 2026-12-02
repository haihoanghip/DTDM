import assert from "node:assert/strict";
import test from "node:test";
import { handlePublicApiRequest } from "./pages-api.js";
import { hashPassword } from "./password-crypto.js";
import { issueSession } from "./session.js";
import { createDemoSeedRecords } from "./demo-data.js";

const user = {
    id: "demo-test-admin",
    email: "demo-admin@example.test",
    name: "Demo Admin",
    picture: "",
    role: "admin",
    student_id: null,
    password_hash: null,
    status: "active",
    auth_version: 1,
    must_change_password: 0,
};
const demoSeedRecords = createDemoSeedRecords();

test("forgot-password reports the required Pages email configuration", async () => {
    const env = {
        DB: {
            prepare() {
                const statement = {
                    bind() {
                        return statement;
                    },
                    run: async () => ({ meta: { changes: 1 } }),
                    first: async () => ({ request_count: 1 }),
                };
                return statement;
            },
        },
    };
    const response = await handlePublicApiRequest({
        request: new Request("https://eduinsight.pages.dev/api/auth/forgot-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ identifier: "student@example.test" }),
        }),
        env,
    });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.match(body.error, /RESEND_API_KEY/);
    assert.match(body.error, /MAIL_FROM/);
});

test("forgot-password handles successful and rejected Resend delivery", async () => {
    const account = {
        id: "reset-user",
        email: "student@example.test",
        name: "Test Student",
        status: "active",
    };
    const env = {
        RESEND_API_KEY: "test-resend-key",
        MAIL_FROM: "EduInsight <noreply@example.test>",
        SESSION_SECRET: "forgot-password-test-secret-with-more-than-32-bytes",
        DB: {
            prepare(sql) {
                const statement = {
                    bind() {
                        return statement;
                    },
                    run: async () => ({ meta: { changes: 1 } }),
                    first: async () => sql.includes("FROM users")
                        ? account
                        : { request_count: 1 },
                };
                return statement;
            },
        },
    };
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => new Response(null, { status: 200 });

    try {
        const response = await handlePublicApiRequest({
            request: new Request("https://eduinsight.pages.dev/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ identifier: account.email }),
            }),
            env,
        });
        const body = await response.json();

        assert.equal(response.status, 200);
        assert.equal(body.success, true);

        const rejectedCases = [
            { providerStatus: 401, responseStatus: 502, message: /API key/i },
            { providerStatus: 403, responseStatus: 502, message: /quyền gửi/i },
            { providerStatus: 422, responseStatus: 502, message: /MAIL_FROM.*xác minh/i },
            { providerStatus: 429, responseStatus: 503, message: /giới hạn tần suất/i },
        ];
        for (const rejectedCase of rejectedCases) {
            globalThis.fetch = async () => Response.json(
                { name: "test_error", message: "provider detail" },
                { status: rejectedCase.providerStatus },
            );
            const rejectedResponse = await handlePublicApiRequest({
                request: new Request("https://eduinsight.pages.dev/api/auth/forgot-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ identifier: account.email }),
                }),
                env,
            });
            const rejectedBody = await rejectedResponse.json();

            assert.equal(rejectedResponse.status, rejectedCase.responseStatus);
            assert.match(rejectedBody.error, rejectedCase.message);
            assert.doesNotMatch(rejectedBody.error, /provider detail|test_error/);
        }
    } finally {
        globalThis.fetch = originalFetch;
    }
});

async function requestAsAdmin(
    path,
    {
        method = "GET",
        body,
        courseRecords = demoSeedRecords,
        storageCsv = null,
        storagePuts = [],
    } = {},
) {
    const record = { ...user };
    const env = {
        SESSION_SECRET: "demo-test-session-secret-with-more-than-32-bytes",
        DB: {
            prepare(sql) {
                let values = [];
                const statement = {
                    first: async () => (
                        sql.includes("FROM demo_course_records")
                            ? null
                            : { ...record }
                    ),
                    all: async () => ({
                        results: sql.includes("FROM demo_course_records")
                            ? courseRecords
                            : [],
                    }),
                    run: async () => {
                        if (sql.includes("SET name = ?, updated_at = CURRENT_TIMESTAMP")) {
                            const [name, id] = values;
                            if (record.id === id) record.name = name;
                        }
                        return { meta: { changes: 1 } };
                    },
                };
                return {
                    ...statement,
                    bind: (...boundValues) => {
                        values = boundValues;
                        return statement;
                    },
                };
            },
        },
        STORAGE: {
            get: async (key) => key === "imports/2026/01/01/scores.csv" && storageCsv
                ? {
                    size: Buffer.byteLength(storageCsv),
                    customMetadata: { filename: "scores.csv" },
                    text: async () => storageCsv,
                }
                : null,
            put: async (key, value, options) => {
                storagePuts.push({ key, value, options });
            },
        },
    };
    const token = await issueSession(env, user);
    const request = new Request(`https://eduinsight.pages.dev${path}`, {
        method,
        headers: {
            Cookie: `__Host-learnwise_session=${token}`,
            ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return handlePublicApiRequest({ request, env });
}

test("authenticated profile API updates the display name but preserves account identity", async () => {
    const response = await requestAsAdmin("/api/profile", {
        method: "PATCH",
        body: { name: "Updated Display Name" },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.user.name, "Updated Display Name");
    assert.equal(body.user.email, user.email);
    assert.equal(body.user.role, user.role);
});

test("profile API rejects empty display names", async () => {
    const response = await requestAsAdmin("/api/profile", {
        method: "PATCH",
        body: { name: "   " },
    });

    assert.equal(response.status, 400);
});

test("authenticated dashboard API returns labeled synthetic data", async () => {
    const response = await requestAsAdmin("/api/dashboard/overview?class_name=K20");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data_mode, "synthetic_demo");
    assert.equal(body.total_students, 12);
});

test("authenticated analytics API returns labeled synthetic data", async () => {
    const response = await requestAsAdmin("/api/analytics");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data_mode, "synthetic_demo");
    assert.equal(body.study_hours_correlation.length, 240);
});

test("authenticated student list is paginated and labeled as synthetic", async () => {
    const response = await requestAsAdmin(
        "/api/students?sort_by=name_asc&page=1&limit=12",
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data_mode, "synthetic_demo");
    assert.equal(body.pagination.total, 60);
    assert.equal(body.students.length, 12);
    assert.ok(body.students.every((student) => student.full_name.includes("DEMO")));
});

test("student details are read from persisted D1 course records", async () => {
    const courseRecords = demoSeedRecords.map((record) => ({ ...record }));
    courseRecords[0].full_name = "Sinh viên DEMO lưu trong D1";
    const response = await requestAsAdmin("/api/students/DEMO-0001", {
        courseRecords,
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.student.full_name, "Sinh viên DEMO lưu trong D1");
});

test("authenticated student creation accepts only demo IDs and persists the record", async () => {
    const response = await requestAsAdmin("/api/students", {
        method: "POST",
        body: {
            student_id: "DEMO-0061",
            full_name: "Sinh viên DEMO 061",
            class_name: "K24-CNTT01",
            attendance_rate: "0.85",
            study_hours: "12",
            assignment_score: "7.5",
            quiz_score: "7",
            completion_rate: "0.8",
            previous_score: "7",
        },
    });

    assert.equal(response.status, 201);
    assert.equal((await response.json()).data_mode, "synthetic_demo");
});

test("student API rejects non-demo identifiers", async () => {
    const response = await requestAsAdmin("/api/students", {
        method: "POST",
        body: {
            student_id: "SV2026-61",
            full_name: "Sinh viên DEMO 061",
            class_name: "K24-CNTT01",
            attendance_rate: 0.85,
            study_hours: 12,
            assignment_score: 7.5,
            quiz_score: 7,
            completion_rate: 0.8,
            previous_score: 7,
        },
    });

    assert.equal(response.status, 400);
});

test("authenticated prediction API returns an explicitly labeled demo estimate", async () => {
    const response = await requestAsAdmin("/api/predict", {
        method: "POST",
        body: {
            attendance_rate: 0.85,
            study_hours: 12,
            assignment_score: 7.5,
            quiz_score: 7,
            completion_rate: 0.8,
            previous_score: 7.2,
        },
    });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.data_mode, "synthetic_demo");
    assert.equal(body.model_version, "demo-heuristic-v1");
    assert.ok(body.predicted_score >= 0 && body.predicted_score <= 10);
});

test("prediction API rejects real student identifiers in demo mode", async () => {
    const response = await requestAsAdmin("/api/predict", {
        method: "POST",
        body: {
            student_id: "SV2026-001",
            attendance_rate: 0.85,
            study_hours: 12,
            assignment_score: 7.5,
            quiz_score: 7,
            completion_rate: 0.8,
            previous_score: 7.2,
        },
    });

    assert.equal(response.status, 400);
});

test("authenticated staff can load metrics computed from a selected R2 CSV", async () => {
    const storageCsv = [
        "attendance_rate,study_hours,assignment_score,quiz_score,completion_rate,previous_score,final_score",
        "0.5,4,4,4,0.5,4,4",
        "0.6,6,5,5,0.6,5,5",
        "0.7,8,6,6,0.7,6,6",
        "0.8,10,7,7,0.8,7,7",
        "0.9,12,8,8,0.9,8,8",
    ].join("\n");
    const response = await requestAsAdmin(
        "/api/ml/model-info?key=imports%2F2026%2F01%2F01%2Fscores.csv",
        { storageCsv },
    );
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data_mode, "uploaded_csv");
    assert.equal(body.is_demo, true);
    assert.equal(body.model_name, "EduInsight CSV Model - scores.csv");
    assert.equal(body.dataset_info.record_count, 5);
    assert.equal(body.classification_metrics.confusion_matrix.length, 3);
});

test("model-info requires a selected CSV key", async () => {
    const response = await requestAsAdmin("/api/ml/model-info");
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.ok(body.error);
});

test("staff can create a demo-labeled CSV copy in R2 without overwriting its source", async () => {
    const storageCsv = [
        "attendance_rate,study_hours,assignment_score,quiz_score,completion_rate,previous_score",
        "0.5,4,4,4,0.5,4",
        "0.6,6,5,5,0.6,5",
        "0.7,8,6,6,0.7,6",
        "0.8,10,7,7,0.8,7",
        "0.9,12,8,8,0.9,8",
    ].join("\n");
    const storagePuts = [];
    const response = await requestAsAdmin("/api/data/generate-demo-labels", {
        method: "POST",
        body: { key: "imports/2026/01/01/scores.csv" },
        storageCsv,
        storagePuts,
    });
    const body = await response.json();

    assert.equal(response.status, 201);
    assert.equal(body.success, true);
    assert.match(body.r2_key, /scores_demo_labeled\.csv$/);
    assert.equal(storagePuts.length, 1);
    assert.match(new TextDecoder().decode(storagePuts[0].value), /,risk_level\r?\n/);
    assert.equal(storagePuts[0].options.customMetadata.labelSource, "heuristic-demo-v1");
});

test("authenticated staff can load and update a labeled demo learning path", async () => {
    const response = await requestAsAdmin("/api/students/DEMO-0001/learning-path");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data_mode, "synthetic_demo");
    assert.equal(body.learning_path.length, 4);
    assert.ok(body.learning_path.every((item) => item.student_id === "DEMO-0001"));

    const updateResponse = await requestAsAdmin("/api/learning-path/11", {
        method: "PATCH",
        body: { status: "Đã hoàn thành" },
    });
    const updateBody = await updateResponse.json();
    assert.equal(updateResponse.status, 200);
    assert.equal(updateBody.data_mode, "synthetic_demo");
});

test("real student IDs do not receive synthetic learning paths", async () => {
    const response = await requestAsAdmin(
        "/api/students/SV2026-001/learning-path",
    );
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.success, false);
    assert.match(body.error, /dữ liệu sinh viên thật chưa được tích hợp/i);
});

const roleLoginPasswordHash = await hashPassword("correct-test-password");

function createRoleLoginDb(currentUser, loginUser) {
    return {
        prepare(sql) {
            const statement = {
                bind() {
                    return statement;
                },
                first: async () => {
                    if (sql.includes("FROM auth_rate_limits")) {
                        return { request_count: 1 };
                    }
                    if (sql.includes("FROM users WHERE id = ?")) {
                        return currentUser;
                    }
                    if (sql.includes("FROM users")) {
                        return loginUser;
                    }
                    return null;
                },
                run: async () => ({ meta: { changes: 1 } }),
            };
            return statement;
        },
    };
}

async function attemptRoleLogin(currentRole, requestedRole) {
    const currentUser = currentRole
        ? {
            id: "current-user",
            email: "current@example.test",
            name: "Current User",
            role: currentRole,
            student_id: null,
            status: "active",
            auth_version: 1,
        }
        : null;
    const loginUser = {
        id: "requested-user",
        email: "requested@example.test",
        name: "Requested User",
        role: requestedRole,
        student_id: null,
        password_hash: roleLoginPasswordHash,
        status: "active",
        auth_version: 1,
        must_change_password: 0,
    };
    const env = {
        SESSION_SECRET: "role-switch-test-secret-with-at-least-32-bytes",
        DB: createRoleLoginDb(currentUser, loginUser),
    };
    const headers = { "Content-Type": "application/json" };
    if (currentUser) {
        headers.Cookie = `learnwise_session=${await issueSession(env, currentUser)}`;
    }

    return handlePublicApiRequest({
        request: new Request("http://localhost/api/auth/login", {
            method: "POST",
            headers,
            body: JSON.stringify({
                identifier: loginUser.email,
                password: "correct-test-password",
            }),
        }),
        env,
    });
}

test("password login rejects a different role without replacing the active session", async () => {
    const response = await attemptRoleLogin("admin", "lecturer");
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.code, "ROLE_CONFLICT");
    assert.match(body.error, /đăng xuất phiên hiện tại/i);
    assert.equal(response.headers.has("Set-Cookie"), false);
});

test("password login allows a different role when no session is active", async () => {
    const response = await attemptRoleLogin(null, "student");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.ok(response.headers.has("Set-Cookie"));
});

test("password login allows account changes within the same role", async () => {
    const response = await attemptRoleLogin("admin", "admin");
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.ok(response.headers.has("Set-Cookie"));
});
