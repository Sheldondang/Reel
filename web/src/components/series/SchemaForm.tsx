"use client";

import { Button, Card, Flex, Input, InputNumber, Select, Switch, Typography } from "antd";

/** A JSON Schema as pydantic writes it for a series' data: strings, numbers, switches, choices, lists and nested objects. */
export type Schema = {
  type?: string;
  title?: string;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: string[];
  anyOf?: Schema[];
  $ref?: string;
  default?: unknown;
  format?: string;
  $defs?: Record<string, Schema>;
};

const LABELS: Record<string, string> = {
  question: "Câu hỏi",
  parts: "Linh kiện",
  role: "Vai trò (cpu, gpu...)",
  name: "Tên",
  price_deal: "Giá deal (đồng)",
  verdicts: "Kết luận",
  case: "Trường hợp",
  result: "Kết quả",
  bench: "Bench",
  suggest: "Gợi ý",
  text: "Nội dung",
  budget: "Ngân sách (đồng)",
  purpose: "Mục đích",
  total: "Tổng (đồng)",
  steps: "Các bước",
  title: "Tiêu đề",
  detail: "Chi tiết",
  product: "Sản phẩm",
  items: "Mục",
};

function resolve(schema: Schema, defs: Record<string, Schema>): Schema {
  if (schema.$ref) return resolve(defs[schema.$ref.split("/").pop() ?? ""] ?? {}, defs);
  if (schema.anyOf) {
    const real = schema.anyOf.filter((one) => one.type !== "null");
    if (real.length === 1) return { ...resolve(real[0], defs), title: schema.title, default: schema.default };
  }
  return schema;
}

/** The value with every empty string, null and empty list removed, so the series' own defaults apply. */
export function cleaned(value: unknown): unknown {
  if (Array.isArray(value)) {
    const list = value.map(cleaned).filter((one) => one !== undefined);
    return list.length ? list : undefined;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .map(([key, one]) => [key, cleaned(one)] as const)
      .filter(([, one]) => one !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  if (value === "" || value === null || value === undefined) return undefined;
  return value;
}

export default function SchemaForm({
  schema,
  defs,
  value,
  onChange,
  label,
  required,
}: {
  schema: Schema;
  defs: Record<string, Schema>;
  value: unknown;
  onChange: (value: unknown) => void;
  label?: string;
  required?: boolean;
}) {
  const one = resolve(schema, defs);
  const shown = (label ? (LABELS[label] ?? label) : "") + (required ? " *" : "");
  const title = <Typography.Text type="secondary">{shown}</Typography.Text>;

  if (one.enum) {
    return (
      <Flex vertical gap={4}>
        {label ? title : null}
        <Select
          allowClear
          value={(value as string) || undefined}
          onChange={(next) => onChange(next ?? "")}
          options={one.enum.map((choice) => ({ value: choice, label: choice }))}
        />
      </Flex>
    );
  }
  if (one.type === "boolean") {
    return (
      <Flex gap={8} align="center">
        <Switch checked={Boolean(value)} onChange={onChange} />
        {title}
      </Flex>
    );
  }
  if (one.type === "integer" || one.type === "number") {
    return (
      <Flex vertical gap={4}>
        {label ? title : null}
        <InputNumber
          style={{ width: "100%" }}
          value={typeof value === "number" ? value : null}
          onChange={(next) => onChange(next ?? "")}
        />
      </Flex>
    );
  }
  if (one.type === "string") {
    return (
      <Flex vertical gap={4}>
        {label ? title : null}
        <Input value={(value as string) ?? ""} onChange={(event) => onChange(event.target.value)} />
      </Flex>
    );
  }
  if (one.type === "array") {
    const inner = resolve(one.items ?? {}, defs);
    const list = Array.isArray(value) ? value : [];
    if (inner.type === "string" || inner.type === "integer") {
      return (
        <Flex vertical gap={4}>
          {label ? title : null}
          <Select
            mode="tags"
            value={list as string[]}
            onChange={(next) => onChange(inner.type === "integer" ? next.map(Number) : next)}
            tokenSeparators={[","]}
          />
        </Flex>
      );
    }
    return (
      <Flex vertical gap={8}>
        {label ? title : null}
        {list.map((item, index) => (
          <Card
            key={index}
            size="small"
            extra={
              <Button size="small" danger type="text" onClick={() => onChange(list.filter((_, at) => at !== index))}>
                Xóa
              </Button>
            }
          >
            <SchemaForm
              schema={inner}
              defs={defs}
              value={item}
              onChange={(next) => onChange(list.map((old, at) => (at === index ? next : old)))}
            />
          </Card>
        ))}
        <Button size="small" onClick={() => onChange([...list, {}])}>
          + Thêm
        </Button>
      </Flex>
    );
  }
  if (one.properties) {
    const record = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    return (
      <Flex vertical gap={10}>
        {label ? title : null}
        {Object.entries(one.properties).map(([key, child]) => (
          <SchemaForm
            key={key}
            schema={child}
            defs={defs}
            label={key}
            required={one.required?.includes(key)}
            value={record[key]}
            onChange={(next) => onChange({ ...record, [key]: next })}
          />
        ))}
      </Flex>
    );
  }
  return null;
}
