
FROM mcr.microsoft.com/dotnet/sdk:8.0

ENV DOTNET_CLI_TELEMETRY_OPTOUT=1 \
    DOTNET_NOLOGO=1 \
    ASPNETCORE_ENVIRONMENT=Development \
    ASPNETCORE_HTTP_PORTS=5080 \
    DataFolder=/data

RUN useradd --create-home --uid 1000 dev \
    && mkdir -p /data \
    && chown -R dev:dev /data

WORKDIR /src

COPY --chown=dev:dev . .

USER dev

RUN dotnet restore CounterQuote.Api/CounterQuote.Api.csproj

WORKDIR /src/CounterQuote.Api

EXPOSE 5080

CMD ["dotnet", "run", "--no-restore", "--no-launch-profile"]