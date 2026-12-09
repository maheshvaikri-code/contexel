using System.Globalization;
using System.Text.Json;

namespace Contexel.Tests;

using Rec = Dictionary<string, object?>;
using Records = List<Dictionary<string, object?>>;

/// <summary>
/// Loads parity/vectors.json into the library's value model, preserving
/// the int-vs-float distinction from the RAW JSON text ("1" -> long,
/// "1.0" -> double) — the property that gives C# a stricter parity
/// envelope than TS (ADR-002 §3).
/// </summary>
public static class VectorData
{
    public static readonly Rec Vectors = Load();

    private static Rec Load()
    {
        string? dir = AppContext.BaseDirectory;
        while (dir is not null && !File.Exists(Path.Combine(dir, "parity", "vectors.json")))
            dir = Path.GetDirectoryName(dir);
        if (dir is null)
            throw new FileNotFoundException("parity/vectors.json not found above test directory");
        using var doc = JsonDocument.Parse(
            File.ReadAllText(Path.Combine(dir, "parity", "vectors.json")));
        return (Rec)Convert(doc.RootElement)!;
    }

    /// <summary>Vectors are UTF-8 JSON, which cannot carry a lone UTF-16 surrogate, so the generator writes a
    /// string that holds one as <c>{"$utf16": [code units]}</c> (ADR-007). Returns that string, or null when
    /// the object is anything else.</summary>
    private static string? DecodeUtf16(JsonElement e)
    {
        var props = e.EnumerateObject().ToList();
        if (props.Count != 1 || props[0].Name != "$utf16") return null;
        if (props[0].Value.ValueKind != JsonValueKind.Array)
            throw new FormatException("$utf16 must hold a list of UTF-16 code units");
        return string.Concat(props[0].Value.EnumerateArray().Select(u =>
        {
            var unit = u.ValueKind == JsonValueKind.Number ? u.GetInt64() : -1;
            if (unit is < 0 or > 0xFFFF)
                throw new FormatException("$utf16 must hold a list of UTF-16 code units");
            return ((char)unit).ToString();
        }));
    }

    public static object? Convert(JsonElement e) => e.ValueKind switch
    {
        JsonValueKind.Null => null,
        JsonValueKind.True => true,
        JsonValueKind.False => false,
        JsonValueKind.String => e.GetString(),
        JsonValueKind.Number =>
            e.GetRawText().IndexOfAny(['.', 'e', 'E']) >= 0
                ? e.GetDouble()
                : (object)e.GetInt64(),
        JsonValueKind.Array => e.EnumerateArray().Select(Convert).ToList(),
        JsonValueKind.Object => (object?)DecodeUtf16(e) ?? e.EnumerateObject()
            .ToDictionary(p => p.Name, p => Convert(p.Value)),
        _ => throw new NotSupportedException(e.ValueKind.ToString()),
    };

    public static Rec AsRec(object? v) => (Rec)v!;
    public static List<object?> AsList(object? v) => (List<object?>)v!;
    public static Records AsRecords(object? v) =>
        AsList(v).Select(x => (Rec)x!).ToList();

    public static Rec Edges => AsRec(Vectors["edges"]);
    public static Rec StageVectors => AsRec(Vectors["stages"]);
    public static Records Fixture => AsRecords(Vectors["fixture"]);
    public static string Query => (string)Vectors["query"]!;

    /// <summary>Structural equality via canonical serialization: sorted
    /// keys make key order irrelevant, and int-vs-float is preserved by
    /// construction ("1" never equals "1.0" — Python json distinguishes
    /// them, and so does this port). Serializer correctness itself is
    /// separately pinned by string-equality vectors.</summary>
    public static bool DeepEquals(object? a, object? b) =>
        Tokens.PythonJson(a) == Tokens.PythonJson(b);

    public static string Show(object? v) => Tokens.PythonJson(v);

    public static void AssertDeepEqual(object? expected, object? actual, string context)
    {
        if (!DeepEquals(expected, actual))
            throw new Xunit.Sdk.XunitException(
                $"{context}\nexpected: {Show(expected)}\nactual:   {Show(actual)}");
    }
}
